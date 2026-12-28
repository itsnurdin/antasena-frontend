"use client";

import { type LucideIcon, Menu, Moon, PanelLeftClose, PanelLeftOpen, Sun, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { type ReactNode, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { LilNurdinCompanion } from "@/components/companion/lil-nurdin";
import { AccountBar, NamespaceLink } from "@/components/operations/account-bar";
import { Logo } from "@/components/ui/logo";
import { PageIcon } from "@/components/ui/page-title";
import { GlobalSearch } from "./global-search";
import { currentHref, NAV_GROUPS, type NavItem } from "./nav-config";
import { SearchTrigger } from "./search-trigger";

const NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);
/** Pages designed but not built yet. They stay listed (see CLAUDE.md: Streams stays disabled) but folded away. */
const PENDING_ITEMS = NAV_ITEMS.filter((item) => !item.ready);
/** Areas with at least one page that works. */
const AREAS = NAV_GROUPS.map((group) => ({
	...group,
	items: group.items.filter((item) => item.ready),
})).filter((group) => group.items.length > 0);
const NARROW = "(max-width: 900px)";
const SIDEBAR_KEY = "antasena:sidebar";

function readCollapsed(): boolean {
	try {
		return localStorage.getItem(SIDEBAR_KEY) === "collapsed";
	} catch {
		return false;
	}
}

function useNarrow() {
	return useSyncExternalStore(
		(notify) => {
			const query = window.matchMedia?.(NARROW);
			query?.addEventListener?.("change", notify);
			return () => query?.removeEventListener?.("change", notify);
		},
		() => Boolean(window.matchMedia?.(NARROW)?.matches),
		() => false,
	);
}

function ThemeToggle({ className }: { className: string }) {
	const { resolvedTheme, setTheme } = useTheme();

	const dark = resolvedTheme === "dark";

	return (
		<button
			type="button"
			onClick={() => setTheme(dark ? "light" : "dark")}
			aria-label="Switch theme"
			title="Switch theme"
			className={`inline-flex shrink-0 items-center justify-center rounded-md ${className}`}
		>
			<span className="dark:hidden">
				<Sun size={16} />
			</span>
			<span className="hidden dark:inline-flex">
				<Moon size={16} />
			</span>
		</button>
	);
}

function PendingItem({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
	const Icon = item.icon;
	return (
		<span
			aria-disabled="true"
			title="Designed in the mockup, not built yet"
			className={`flex cursor-not-allowed items-center gap-2.5 rounded-md px-2.5 py-1.5 text-side-mute ${collapsed ? "justify-center" : ""}`}
		>
			<Icon size={16} aria-hidden="true" />
			<span className={collapsed ? "sr-only" : "truncate"}>{item.label}</span>
		</span>
	);
}

/** One line of either menu: an area on the left, a page of the current area beside it. */
function MenuLink({
	label,
	href,
	icon: Icon,
	current,
	here,
	compact,
}: {
	label: string;
	href: string;
	icon: LucideIcon;
	/** This is the page that is open. */
	current: boolean;
	/** Drawn as chosen: the page itself, or the area it is in. */
	here: boolean;
	compact: boolean;
}) {
	return (
		<Link
			href={href}
			title={compact ? label : undefined}
			aria-current={current ? "page" : undefined}
			className={`flex min-h-9 shrink-0 items-center rounded-sm ${
				compact ? "size-9 justify-center" : "gap-2.5 px-2 py-1"
			} ${
				here
					? "bg-side-act font-semibold text-side-act-fg"
					: "font-medium hover:bg-side-hover"
			}`}
		>
			<Icon
				size={19}
				strokeWidth={1.7}
				aria-hidden="true"
				className={`shrink-0 ${here ? "" : "text-side-mute"}`}
			/>
			<span className={compact ? "sr-only" : "truncate"}>{label}</span>
		</Link>
	);
}

export function AppShell({ children }: { children: ReactNode }) {
	const pathname = usePathname();
	const current = currentHref(pathname, NAV_ITEMS);
	const CurrentIcon = NAV_ITEMS.find((item) => item.href === current)?.icon;
	const narrow = useNarrow();
	const area = AREAS.find((group) => group.items.some((item) => item.href === current));
	/** The second menu: the pages of the current area, when there is more than one. */
	const pages = area && area.items.length > 1 ? area : undefined;
	// Only one of the two menus is wide at a time, so tables keep their room.
	const [pagesWide, setPagesWide] = useState(false);
	// Expanded on first render (server and client agree), then the saved choice is applied.
	const [collapsed, setCollapsed] = useState(false);
	useEffect(() => {
		setCollapsed(readCollapsed());
	}, []);
	const compact = collapsed || Boolean(pages && pagesWide);
	const toggleSidebar = () => {
		setPagesWide(false);
		setCollapsed(() => {
			const next = !compact;
			try {
				localStorage.setItem(SIDEBAR_KEY, next ? "collapsed" : "expanded");
			} catch {
				/* Blocked storage only forgets the choice. */
			}
			return next;
		});
	};
	// Narrow screens: the links live in a menu that closes on navigation and on Escape.
	const [menuOpen, setMenuOpen] = useState(false);
	const menuButton = useRef<HTMLButtonElement>(null);
	// biome-ignore lint/correctness/useExhaustiveDependencies: a new route closes the menu.
	useEffect(() => setMenuOpen(false), [pathname]);
	useEffect(() => {
		if (!menuOpen) return;
		const onKey = (event: KeyboardEvent) => {
			if (event.key !== "Escape") return;
			setMenuOpen(false);
			menuButton.current?.focus();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [menuOpen]);
	// Keep the current page's link in view inside the menu.
	const mobileCurrent = useRef<HTMLAnchorElement>(null);
	useEffect(() => {
		if (current)
			mobileCurrent.current?.scrollIntoView?.({ block: "nearest", inline: "center" });
	}, [current]);
	// The same for the menus beside the page, which scroll on a short window.
	const sidebar = useRef<HTMLElement>(null);
	useEffect(() => {
		const link = current && sidebar.current?.querySelector<HTMLElement>("[aria-current=page]");
		const box = link ? link.parentElement : null;
		if (!link || !box) return;
		const view = box.getBoundingClientRect();
		const place = link.getBoundingClientRect();
		if (place.bottom > view.bottom) box.scrollTop += place.bottom - view.bottom + 12;
		else if (place.top < view.top) box.scrollTop -= view.top - place.top + 12;
	}, [current]);
	const toggleButton = (
		<button
			type="button"
			onClick={toggleSidebar}
			aria-expanded={!compact}
			aria-controls="main-navigation-list"
			aria-label={compact ? "Expand sidebar" : "Collapse sidebar"}
			title={compact ? "Expand sidebar" : "Collapse sidebar"}
			className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-side-mute hover:bg-side-hover hover:text-side-fg"
		>
			{compact ? (
				<PanelLeftOpen size={18} aria-hidden="true" />
			) : (
				<PanelLeftClose size={18} aria-hidden="true" />
			)}
		</button>
	);
	return (
		<div className="grid min-h-screen grid-cols-[auto_minmax(0,1fr)] max-[900px]:grid-cols-1">
			<a
				href="#main-content"
				className="sr-only rounded-md bg-accent px-3 py-2 font-semibold text-accent-ink focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50"
			>
				Skip to main content
			</a>
			<aside
				ref={sidebar}
				aria-label="Main navigation"
				data-collapsed={compact ? "true" : "false"}
				className="sidebar sticky top-2 my-2 ml-2 flex h-[calc(100dvh-1rem)] overflow-hidden rounded-lg border border-side-line bg-bg text-side-fg max-[900px]:hidden"
			>
				<div
					className={`flex flex-col gap-3 bg-side-bg py-3 motion-safe:transition-[width] ${compact ? "w-16" : "w-56 min-[1700px]:w-64"}`}
				>
					<div
						className={`flex shrink-0 items-center gap-1 ${compact ? "flex-col" : "justify-between pr-3 pl-4"}`}
					>
						<Link href="/home" className="flex min-w-0 items-center gap-2.5 rounded-md">
							<Logo size={32} />
							<b
								className={
									compact ? "sr-only" : "text-base font-semibold text-accent"
								}
							>
								Antasena
							</b>
						</Link>
						{toggleButton}
					</div>
					{narrow ? null : (
						<SearchTrigger
							compact={compact}
							className={`border-transparent bg-surface2 text-side-mute hover:text-side-fg ${compact ? "" : "mx-3"}`}
						/>
					)}
					<nav
						id="main-navigation-list"
						aria-label="Areas"
						className={`flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto py-0.5 [scrollbar-width:thin] ${compact ? "items-center" : "px-3"}`}
					>
						{AREAS.map((group) => (
							<MenuLink
								key={group.label}
								label={group.label}
								href={group.items[0].href}
								icon={group.icon}
								// An area of several pages leaves "current" to the page beside it.
								current={group.items.length === 1 && group === area}
								here={group === area}
								compact={compact}
							/>
						))}
						{compact ? (
							<div className="sr-only">
								<h2>Not built yet</h2>
								{PENDING_ITEMS.map((item) => (
									<PendingItem key={item.href} item={item} collapsed />
								))}
							</div>
						) : (
							<details className="mt-auto rounded-md px-2 py-1 text-side-mute">
								<summary className="cursor-pointer py-1 text-xs">
									Not built yet ({PENDING_ITEMS.length})
								</summary>
								<div className="flex flex-col gap-0.5 pt-1">
									{PENDING_ITEMS.map((item) => (
										<PendingItem
											key={item.href}
											item={item}
											collapsed={false}
										/>
									))}
								</div>
							</details>
						)}
					</nav>
					{narrow ? null : (
						<div
							className={`shrink-0 rounded-lg bg-surface2 ${compact ? "mx-2 py-1.5" : "mx-3 p-1.5"}`}
						>
							<div
								className={`flex items-center gap-1.5 ${compact ? "flex-col" : ""}`}
							>
								<AccountBar place="sidebar" compact={compact} />
								<ThemeToggle className="size-9 border border-side-line bg-surface text-side-mute hover:text-side-fg" />
							</div>
							<NamespaceLink compact={compact} />
						</div>
					)}
				</div>
				{pages ? (
					<div
						className={`flex flex-col gap-2 py-3 motion-safe:transition-[width] ${pagesWide ? "w-56" : "w-14 items-center"}`}
					>
						<div
							className={`flex min-h-9 items-center ${pagesWide ? "justify-between pr-2 pl-4" : ""}`}
						>
							{pagesWide ? (
								<h2 className="truncate text-accent">{pages.label}</h2>
							) : null}
							<button
								type="button"
								onClick={() => setPagesWide((old) => !old)}
								aria-expanded={pagesWide}
								aria-controls="area-pages"
								aria-label={pagesWide ? "Hide page names" : "Show page names"}
								title={pagesWide ? "Hide page names" : "Show page names"}
								className="inline-flex size-9 items-center justify-center rounded-md text-side-mute hover:bg-side-hover hover:text-side-fg"
							>
								{pagesWide ? (
									<PanelLeftClose size={18} aria-hidden="true" />
								) : (
									<PanelLeftOpen size={18} aria-hidden="true" />
								)}
							</button>
						</div>
						<nav
							id="area-pages"
							aria-label={`Pages in ${pages.label}`}
							className={`flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto py-0.5 [scrollbar-width:thin] ${pagesWide ? "px-3" : "items-center"}`}
						>
							{pages.items.map((item) => (
								<MenuLink
									key={item.href}
									label={item.label}
									href={item.href}
									icon={item.icon}
									current={item.href === current}
									here={item.href === current}
									compact={!pagesWide}
								/>
							))}
						</nav>
					</div>
				) : null}
			</aside>
			<div className="flex min-w-0 flex-col">
				<header className="sticky top-0 z-10 flex min-h-14 flex-wrap items-center justify-end gap-x-3 gap-y-2 border-b border-line bg-bg px-5 py-2 min-[901px]:hidden">
					<button
						ref={menuButton}
						type="button"
						aria-expanded={menuOpen}
						aria-controls="mobile-navigation"
						aria-label={menuOpen ? "Close menu" : "Open menu"}
						onClick={() => setMenuOpen((old) => !old)}
						className="inline-flex size-11 items-center justify-center rounded-md border border-line bg-surface text-ink min-[901px]:hidden"
					>
						{menuOpen ? (
							<X size={18} aria-hidden="true" />
						) : (
							<Menu size={18} aria-hidden="true" />
						)}
					</button>
					{narrow ? (
						<>
							<SearchTrigger className="mr-auto h-11 max-w-md flex-1 border-line bg-surface text-muted hover:border-accent" />
							<AccountBar />
							<ThemeToggle className="size-11 border border-line bg-surface text-ink hover:border-accent" />
						</>
					) : null}
					<nav
						id="mobile-navigation"
						aria-label="Mobile navigation"
						className={`${menuOpen ? "flex" : "hidden"} max-h-[calc(100dvh-7rem)] w-full flex-col gap-3 overflow-y-auto text-sm min-[901px]:hidden`}
					>
						{AREAS.map((group) => (
							<div key={group.label} className="flex flex-col">
								{group.items.length > 1 ? (
									<span className="eyebrow">{group.label}</span>
								) : null}
								{group.items.map((item) => {
									const active = item.href === current;
									return (
										<Link
											key={item.href}
											ref={active ? mobileCurrent : undefined}
											href={item.href}
											aria-current={active ? "page" : undefined}
											onClick={() => setMenuOpen(false)}
											className={`inline-flex min-h-11 items-center text-accent ${
												active
													? "font-bold underline underline-offset-4"
													: ""
											}`}
										>
											{item.label}
										</Link>
									);
								})}
							</div>
						))}
					</nav>
				</header>
				<main
					id="main-content"
					tabIndex={-1}
					className="flex min-w-0 flex-col gap-4 px-4 pt-2 pb-44 outline-none"
				>
					<PageIcon
						value={CurrentIcon ? <CurrentIcon size={23} strokeWidth={1.7} /> : null}
					>
						{children}
					</PageIcon>
				</main>
			</div>
			{/* Mounted once, outside the parts that come and go, so a running answer is never lost. */}
			<div className="fixed right-4 bottom-4 z-40">
				<LilNurdinCompanion />
			</div>
			<GlobalSearch />
		</div>
	);
}
