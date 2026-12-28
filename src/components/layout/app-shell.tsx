"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
	type CSSProperties,
	type ReactNode,
	useCallback,
	useEffect,
	useRef,
	useState,
	useSyncExternalStore,
} from "react";
import { LilNurdinCompanion } from "@/components/companion/lil-nurdin";
import { HomeHistory } from "@/components/portal/home-history";
import { Ico, type IconName } from "@/components/portal/ico";
import { useListWidth } from "@/components/portal/list-width";
import { MenuFooter } from "@/components/portal/menu-footer";
import { PageMeta } from "@/components/portal/page-head";
import { Tip } from "@/components/portal/tip";
import { Toaster } from "@/components/portal/toast";
import { Logo } from "@/components/ui/logo";
import { admit, useChatSession } from "@/lib/home-chat";
import { usePagePlace } from "@/lib/list-place";
import { storedValue } from "@/lib/stored-value";
import { GlobalSearch } from "./global-search";
import { currentHref, NAV_GROUPS, NAV_ITEMS, type NavGroup, type NavItem } from "./nav-config";
import { openSearch } from "./open-search";

const NARROW = "(max-width: 900px)";
/** One menu level is wide at a time: the area panel, the main menu, or neither. */
type Mode = "sub" | "main" | "min";
const storedMode = storedValue("antasena:nav", (value) => ["sub", "main", "min"].includes(value));

function useMedia(query: string) {
	return useSyncExternalStore(
		(notify) => {
			const media = window.matchMedia?.(query);
			media?.addEventListener?.("change", notify);
			return () => media?.removeEventListener?.("change", notify);
		},
		() => Boolean(window.matchMedia?.(query)?.matches),
		() => false,
	);
}

const NOTES: Record<NavItem["data"], string> = {
	live: "Live page · read from Durin, morax and Airflow through the Antasena API",
	mixed: "Live page · parts marked “Sample” are examples of what comes next and are not connected",
	sample: "Sample page · everything here is made-up example data, not connected yet · its buttons change nothing",
	text: "Guidance page · written text, it reads no data",
};

function PageLink({
	item,
	current,
	folded,
	onNavigate,
}: {
	item: NavItem;
	current?: string;
	/** Only the icon shows, so the name has to be given. */
	folded?: boolean;
	onNavigate?: () => void;
}) {
	return (
		<Link
			href={item.href}
			className="ni"
			data-tip={item.label}
			aria-label={folded ? item.label : undefined}
			aria-current={item.href === current ? "page" : undefined}
			onClick={onNavigate}
		>
			<Ico name={item.icon} />
			<span className="t">{item.label}</span>
			{item.phase ? (
				<span className="bdg" title={`Roadmap phase ${item.phase}`}>
					{item.phase}
				</span>
			) : null}
		</Link>
	);
}

/** The headings of a long page, for "On this page". Pages with their own tabs have none. */
function useHeadings(pathname: string) {
	const [headings, setHeadings] = useState<string[]>([]);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new page is read again.
	useEffect(() => {
		const main = document.getElementById("main-content");
		if (!main) return;
		let frame = 0;
		const read = () => {
			const next = pageHeadings().map((node) => node.textContent?.trim() ?? "");
			setHeadings((old) => (old.join("\n") === next.join("\n") ? old : next));
		};
		const later = () => {
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(read);
		};
		read();
		const watch = new MutationObserver(later);
		watch.observe(main, { childList: true, subtree: true });
		return () => {
			cancelAnimationFrame(frame);
			watch.disconnect();
		};
	}, [pathname]);
	return headings;
}

function pageHeadings(): HTMLElement[] {
	const main = document.getElementById("main-content");
	if (!main || main.querySelector(".x3,.duo,.steps,.tabs")) return [];
	return [...main.querySelectorAll<HTMLElement>(".panel h3,summary")].filter((node) =>
		node.textContent?.trim(),
	);
}

function jumpTo(index: number) {
	const heading = pageHeadings()[index];
	if (!heading) return;
	const details = heading.closest("details");
	if (details) details.open = true;
	const calm = window.matchMedia?.("(prefers-reduced-motion:reduce)").matches;
	heading.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
	const box = heading.closest("header") ?? heading;
	box.classList.remove("jumped");
	void box.offsetWidth;
	box.classList.add("jumped");
}

export function AppShell({ children }: { children: ReactNode }) {
	const pathname = usePathname();
	const current = currentHref(pathname, NAV_ITEMS);
	const page = NAV_ITEMS.find((item) => item.href === current);
	const area = NAV_GROUPS.find((group) => group.items.some((item) => item.href === current));
	const narrow = useMedia(NARROW);
	const small = useMedia("(max-width: 1199px)");
	const saved = storedMode.use() as Mode | null;
	const mode: Mode = saved ?? (small ? "min" : "sub");
	const home = current === "/home";
	/** Pages without a second panel. */
	const solo = !area || current === "/overview";
	/** On Home the history hides itself unless the reader pinned it. */
	const auto = home && !narrow && mode !== "sub";
	const mainWide = mode === "main" || (solo && mode === "sub");
	const areaWide = !solo && (mode === "sub" || auto);
	/** A folded panel shows only icons, so its entries need a name. */
	const mainFolded = !narrow && !mainWide;
	const areaFolded = !narrow && !areaWide;
	const width = useListWidth();

	// On every page, so an answer that is still running never reaches the next person.
	const { person } = useChatSession();
	useEffect(() => admit(person), [person]);

	// Each area reopens on the page last used in it.
	const last = useRef<Record<string, string>>({});
	if (area && current && !solo) last.current[area.id] = current;

	// Narrow screens: the menu is a drawer, and an area opens in place.
	const [drawer, setDrawer] = useState(false);
	const [openArea, setOpenArea] = useState<Record<string, boolean>>({});
	const menuButton = useRef<HTMLButtonElement>(null);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new page closes the drawer.
	useEffect(() => {
		setDrawer(false);
		setOpenArea(area ? { [area.id]: true } : {});
	}, [pathname]);
	// The open drawer takes the focus, and gives it back if it still has it when it closes.
	useEffect(() => {
		if (!drawer) return;
		document.getElementById("navt")?.focus();
		const onKey = (event: KeyboardEvent) => {
			if (event.key === "Escape" && !document.querySelector(".pop,dialog[open]"))
				setDrawer(false);
		};
		window.addEventListener("keydown", onKey);
		return () => {
			window.removeEventListener("keydown", onKey);
			const at = document.activeElement;
			if (!at || at === document.body || at.closest("#sn")) menuButton.current?.focus();
		};
	}, [drawer]);

	// Home has its own background, and the menu and the bar on top let it through.
	useEffect(() => {
		document.body.classList.toggle("home", home);
		return () => document.body.classList.remove("home");
	}, [home]);

	const { peeked, peek } = usePeek(auto);
	const headings = useHeadings(pathname);
	const scroller = useRef<HTMLDivElement>(null);
	usePagePlace(scroller, pathname);
	const toggleMain = () => {
		if (narrow) return setDrawer(false);
		storedMode.set(mainWide ? "min" : solo ? "sub" : "main");
	};
	const mainLabel = narrow
		? "Close menu"
		: mainWide
			? "Collapse the main menu"
			: "Expand the main menu";
	const areaLabel = home
		? auto
			? "Always show conversations"
			: "Hide conversations"
		: areaWide
			? "Collapse the area panel"
			: "Expand the area panel";
	const areaToggle = (
		<button
			type="button"
			className="ib"
			id="subt"
			data-tip={areaLabel}
			aria-label={areaLabel}
			aria-expanded={areaWide}
			onClick={() => storedMode.set(mode === "sub" ? "min" : "sub")}
		>
			<Ico name={areaWide && !auto ? "fold" : "unfold"} />
		</button>
	);
	const listed = (group: NavGroup) => group.items.filter((item) => !item.quick && !item.unlisted);
	const quick = (group: NavGroup) => group.items.filter((item) => item.quick);
	const [workspace, ...areas] = NAV_GROUPS;
	const classes = [
		"app",
		mainWide && "x1",
		areaWide && "x2",
		solo && "nosub",
		auto && "au",
		auto && peeked && "peek",
		drawer && "open",
	];

	return (
		<div
			id="app"
			className={classes.filter(Boolean).join(" ")}
			style={width ? ({ "--lw": `${width}px` } as CSSProperties) : undefined}
		>
			<a
				href="#main-content"
				className="sr-only rounded-md bg-accent px-3 py-2 font-semibold text-accent-ink focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50"
			>
				Skip to main content
			</a>
			{/* biome-ignore lint/a11y/noStaticElementInteractions lint/a11y/useKeyWithClickEvents: Escape does the same. */}
			<div className="scrim" onClick={() => setDrawer(false)} />
			<header className="mtop" inert={drawer}>
				<button
					ref={menuButton}
					type="button"
					className="ib"
					aria-label="Open menu"
					aria-controls="sn"
					aria-expanded={drawer}
					onClick={() => setDrawer(true)}
				>
					<Ico name="menu" />
				</button>
				<Link href="/home" className="bra" aria-label="Antasena, home">
					<Logo size={32} />
					<b>Antasena</b>
				</Link>
				<button type="button" className="ib" aria-label="Search" onClick={openSearch}>
					<Ico name="find" />
				</button>
			</header>
			<aside className="sn" id="sn" aria-label="Menu">
				<nav className="l1" aria-label="Main navigation">
					<div className="l1h">
						<Link href="/home" className="bra" aria-label="Antasena, home">
							<Logo size={32} />
							<b>Antasena</b>
						</Link>
						<button
							type="button"
							className="ib"
							id="navt"
							data-tip={mainLabel}
							aria-label={mainLabel}
							aria-expanded={mainWide}
							onClick={toggleMain}
						>
							<Ico name={narrow ? "close" : mainWide ? "fold" : "unfold"} />
						</button>
					</div>
					<button
						type="button"
						className="ni sbtn"
						data-tip="Search"
						aria-label={mainFolded ? "Search" : undefined}
						aria-haspopup="dialog"
						aria-keyshortcuts="Meta+K Control+K"
						onClick={openSearch}
					>
						<Ico name="find" />
						<span className="t">Search</span>
						{/* biome-ignore lint/a11y/noAriaHiddenOnFocusable: a key hint is not focusable. */}
						<kbd aria-hidden="true">Ctrl K</kbd>
					</button>
					<div className="l1a" id="l1a">
						{workspace.items.map((item) => {
							const isHome = item.href === "/home";
							return (
								<Link
									key={item.href}
									href={item.href}
									className="ni"
									data-home={isHome || undefined}
									data-tip={isHome && auto ? undefined : item.label}
									aria-label={mainFolded ? item.label : undefined}
									aria-current={item.href === current ? "page" : undefined}
									aria-expanded={isHome && auto ? peeked : undefined}
									aria-controls={isHome && auto ? "l2" : undefined}
									onClick={(event) => {
										if (!isHome || !auto) return;
										// Already on Home: the entry shows the conversations instead.
										event.preventDefault();
										const keyboard = event.detail === 0;
										peek(!keyboard || !peeked);
										if (keyboard && !peeked)
											setTimeout(() => {
												document
													.querySelector<HTMLElement>("#l2 button")
													?.focus();
											}, 40);
									}}
								>
									<Ico name={item.icon} />
									<span className="t">{item.label}</span>
								</Link>
							);
						})}
						{areas.map((group) => {
							const open = Boolean(openArea[group.id]);
							const here = !solo && group === area;
							const inside = (
								<>
									<Ico name={group.icon} />
									<span className="t">{group.label}</span>
									<Ico name="chev" className="chv" />
								</>
							);
							return (
								<div key={group.id} className={`g ${open ? "open" : ""}`}>
									{narrow ? (
										<button
											type="button"
											className="ni"
											aria-expanded={open}
											aria-current={here || undefined}
											onClick={() =>
												setOpenArea((old) => ({
													...old,
													[group.id]: !open,
												}))
											}
										>
											{inside}
										</button>
									) : (
										<Link
											href={last.current[group.id] ?? group.items[0].href}
											className="ni"
											data-tip={group.label}
											aria-label={mainFolded ? group.label : undefined}
											aria-current={here || undefined}
										>
											{inside}
										</Link>
									)}
									{narrow ? (
										<div className="kids">
											{[...listed(group), ...quick(group)].map((item) => (
												<PageLink
													key={item.href}
													item={item}
													current={current}
													onNavigate={() => setDrawer(false)}
												/>
											))}
										</div>
									) : null}
								</div>
							);
						})}
					</div>
					<MenuFooter narrow={narrow} />
				</nav>
				{solo || !area ? null : (
					<nav
						className="l2"
						id="l2"
						aria-label={home ? "Conversations" : `Pages in ${area.label}`}
					>
						<div className="l2h">
							<h2>{home ? "Conversations" : area.label}</h2>
							{areaToggle}
						</div>
						{home ? (
							<HomeHistory />
						) : (
							<div className="l2b">
								{listed(area).map((item) => (
									<PageLink
										key={item.href}
										item={item}
										current={current}
										folded={areaFolded}
									/>
								))}
								{quick(area).length ? (
									<div className="lbl">Quick actions</div>
								) : null}
								{quick(area).map((item) => (
									<PageLink
										key={item.href}
										item={item}
										current={current}
										folded={areaFolded}
									/>
								))}
								{headings.length > 2 && page?.outline !== false ? (
									<>
										<div className="lbl">On this page</div>
										{headings.map((text, index) => (
											<button
												// biome-ignore lint/suspicious/noArrayIndexKey: headings may repeat.
												key={index}
												type="button"
												className="ni jmp"
												title={text}
												onClick={() => jumpTo(index)}
											>
												<span className="t">{text}</span>
											</button>
										))}
									</>
								) : null}
							</div>
						)}
					</nav>
				)}
			</aside>
			<div className="main" inert={drawer}>
				<aside className="mockbar" aria-label="About this page">
					<div role="note">{NOTES[page?.data ?? "live"]}</div>
				</aside>
				<div className="scr" id="scr" ref={scroller}>
					<main className="view" id="main-content" tabIndex={-1}>
						<PageMeta value={{ icon: page?.icon ?? ("info" as IconName) }}>
							{children}
						</PageMeta>
					</main>
				</div>
			</div>
			{/* Mounted once, outside the parts that come and go, so a running answer is never lost.
			    Home has its own conversation, so the pet stays out of its way there. */}
			<div className={`fixed right-4 bottom-4 z-40 ${home ? "hidden" : ""}`} inert={drawer}>
				<LilNurdinCompanion />
			</div>
			<GlobalSearch />
			<Tip />
			<Toaster />
		</div>
	);
}

/** Conversations on Home that slide over the page while the menu entry or the edge is pointed at. */
function usePeek(auto: boolean) {
	const [peeked, setPeeked] = useState(false);
	const state = useRef({ shown: false, wanted: false, timer: 0 });
	const peek = useCallback((show: boolean, wait = 0) => {
		const now = state.current;
		window.clearTimeout(now.timer);
		now.wanted = show;
		const apply = () => {
			now.shown = show;
			setPeeked(show);
		};
		if (wait) now.timer = window.setTimeout(apply, wait);
		else apply();
	}, []);
	useEffect(() => {
		if (!auto) return;
		const now = state.current;
		const inside = (node: EventTarget | null) =>
			node instanceof Element && Boolean(node.closest("#l2,#l1a [data-home]"));
		const over = (event: PointerEvent) => {
			if (event.pointerType !== "mouse") return;
			if (inside(event.target) || event.clientX < 8) {
				if (!now.wanted || !now.shown) peek(true, now.shown ? 0 : 90);
			} else if (now.wanted && document.activeElement?.id !== "hq") {
				peek(false, now.shown ? 320 : 0);
			}
		};
		const leave = () => {
			if (now.wanted) peek(false, 320);
		};
		const down = (event: PointerEvent) => {
			if (now.shown && !inside(event.target)) peek(false);
		};
		const focus = (event: FocusEvent) => {
			if (!now.shown || !now.wanted || inside(event.target)) return;
			if ((event.target as Element | null)?.id === "main-content") return;
			if (!document.querySelector("#l2:hover")) peek(false);
		};
		const key = (event: KeyboardEvent) => {
			if (event.key !== "Escape" || !now.shown) return;
			event.stopImmediatePropagation();
			peek(false);
			document.querySelector<HTMLElement>("#l1a [data-home]")?.focus();
		};
		document.addEventListener("pointerover", over);
		document.documentElement.addEventListener("pointerleave", leave);
		document.addEventListener("pointerdown", down);
		document.addEventListener("focusin", focus);
		document.addEventListener("keydown", key, true);
		return () => {
			document.removeEventListener("pointerover", over);
			document.documentElement.removeEventListener("pointerleave", leave);
			document.removeEventListener("pointerdown", down);
			document.removeEventListener("focusin", focus);
			document.removeEventListener("keydown", key, true);
			peek(false);
		};
	}, [auto, peek]);
	return { peeked, peek };
}
