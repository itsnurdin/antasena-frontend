"use client";

import { ChevronLeft, ChevronRight, Menu, Moon, Sun, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { LilNurdinCompanion } from "@/components/companion/lil-nurdin";
import { AccountBar } from "@/components/operations/account-bar";
import { Logo } from "@/components/ui/logo";
import { GlobalSearch } from "./global-search";
import { currentHref, NAV_GROUPS, type NavItem } from "./nav-config";
import { SearchTrigger } from "./search-trigger";

const NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);
/** Pages designed but not built yet. They stay listed (see CLAUDE.md: Streams stays disabled) but folded away. */
const PENDING_ITEMS = NAV_ITEMS.filter((item) => !item.ready);
const SIDEBAR_KEY = "antasena:sidebar";

function readCollapsed(): boolean {
	try {
		return localStorage.getItem(SIDEBAR_KEY) === "collapsed";
	} catch {
		return false;
	}
}

function ThemeToggle() {
	const { resolvedTheme, setTheme } = useTheme();

	const dark = resolvedTheme === "dark";

	return (
		<button
			type="button"
			onClick={() => setTheme(dark ? "light" : "dark")}
			aria-label="Switch theme"
			className="inline-flex size-9 items-center justify-center rounded-md border border-line bg-surface text-ink hover:border-accent max-[900px]:size-11"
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

export function AppShell({ children }: { children: ReactNode }) {
	const pathname = usePathname();
	const current = currentHref(pathname, NAV_ITEMS);
	// Expanded on first render (server and client agree), then the saved choice is applied.
	const [collapsed, setCollapsed] = useState(false);
	useEffect(() => {
		setCollapsed(readCollapsed());
	}, []);
	const toggleSidebar = () => {
		setCollapsed((old) => {
			const next = !old;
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
	// The same for the sidebar, which scrolls on a short window. Only the sidebar moves.
	const sidebar = useRef<HTMLElement>(null);
	useEffect(() => {
		const link = current && sidebar.current?.querySelector<HTMLElement>("[aria-current=page]");
		if (!sidebar.current || !link) return;
		const view = sidebar.current.getBoundingClientRect();
		const box = link.getBoundingClientRect();
		if (box.bottom > view.bottom) sidebar.current.scrollTop += box.bottom - view.bottom + 12;
		else if (box.top < view.top) sidebar.current.scrollTop -= view.top - box.top + 12;
	}, [current]);
	const toggleButton = (
		<button
			type="button"
			onClick={toggleSidebar}
			aria-expanded={!collapsed}
			aria-controls="main-navigation-list"
			aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
			title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
			className="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-side-mute hover:bg-side-hover hover:text-side-fg"
		>
			{collapsed ? (
				<ChevronRight size={18} aria-hidden="true" />
			) : (
				<ChevronLeft size={18} aria-hidden="true" />
			)}
		</button>
	);
	return (
		<div
			className={`grid min-h-screen max-[900px]:grid-cols-1 ${
				collapsed ? "grid-cols-[84px_minmax(0,1fr)]" : "grid-cols-[260px_minmax(0,1fr)]"
			}`}
		>
			<a
				href="#main-content"
				className="sr-only rounded-md bg-accent px-3 py-2 font-semibold text-accent-ink focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50"
			>
				Skip to main content
			</a>
			<aside
				ref={sidebar}
				aria-label="Main navigation"
				data-collapsed={collapsed ? "true" : "false"}
				className="sidebar sticky top-3 mt-3 mb-3 ml-3 flex h-[calc(100dvh-1.5rem)] flex-col gap-3 overflow-y-auto overflow-x-hidden rounded-lg bg-side-bg px-2.5 py-3 text-side-fg [scrollbar-color:var(--side-line)_transparent] [scrollbar-width:thin] max-[900px]:hidden"
			>
				<div
					className={`flex items-center gap-1 ${collapsed ? "flex-col" : "justify-between"}`}
				>
					<Link
						href="/home"
						className={`flex min-w-0 items-center gap-2.5 px-1 py-1 ${collapsed ? "justify-center" : ""}`}
					>
						<Logo />
						<span className={collapsed ? "sr-only" : "flex flex-col leading-tight"}>
							<b className="text-base tracking-tight">Antasena</b>
							<small className="whitespace-nowrap text-xs text-side-mute">
								DCI Data Platform
							</small>
						</span>
					</Link>
					{toggleButton}
				</div>
				<nav id="main-navigation-list" className="flex flex-col gap-3">
					{NAV_GROUPS.filter((group) => group.items.some((item) => item.ready)).map(
						(group) => (
							<div key={group.label} className="flex flex-col gap-0.5">
								<div
									className={
										collapsed
											? "mx-3 border-t border-side-line"
											: "px-2.5 pb-0.5 text-xs text-side-mute"
									}
								>
									<span className={collapsed ? "sr-only" : undefined}>
										{group.label}
									</span>
								</div>
								{group.items
									.filter((item) => item.ready)
									.map((item) => {
										const active = item.href === current;
										const Icon = item.icon;
										return (
											<Link
												key={item.href}
												href={item.href}
												title={collapsed ? item.label : undefined}
												aria-current={active ? "page" : undefined}
												className={`relative flex items-center rounded-md text-left font-medium hover:bg-side-hover ${
													collapsed
														? "mx-auto size-11 justify-center"
														: "gap-2.5 px-2.5 py-1"
												} ${active ? "bg-side-act font-semibold text-side-act-fg before:absolute before:inset-y-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-hl" : ""}`}
											>
												<Icon
													size={collapsed ? 20 : 16}
													aria-hidden="true"
												/>
												<span
													className={collapsed ? "sr-only" : "truncate"}
												>
													{item.label}
												</span>
											</Link>
										);
									})}
							</div>
						),
					)}
				</nav>
				{!collapsed && (
					<details className="mt-auto rounded-md px-2.5 py-1 text-side-mute">
						<summary className="cursor-pointer py-1 text-xs">
							Not built yet ({PENDING_ITEMS.length})
						</summary>
						<div className="flex flex-col gap-0.5 pt-1">
							{PENDING_ITEMS.map((item) => (
								<PendingItem key={item.href} item={item} collapsed={false} />
							))}
						</div>
					</details>
				)}
				{collapsed && (
					<div className="sr-only">
						<h2>Not built yet</h2>
						{PENDING_ITEMS.map((item) => (
							<PendingItem key={item.href} item={item} collapsed />
						))}
					</div>
				)}
			</aside>
			<div className="flex min-w-0 flex-col">
				<header className="sticky top-0 z-10 flex min-h-14 flex-wrap items-center justify-end gap-x-3 gap-y-2 bg-bg px-5 py-2 after:absolute after:inset-x-5 after:bottom-0 after:h-px after:bg-line">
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
					<SearchTrigger className="mr-auto h-9 w-full max-w-md min-w-0 flex-1 max-[900px]:h-11" />
					<AccountBar />
					<ThemeToggle />
					<LilNurdinCompanion />
					<nav
						id="mobile-navigation"
						aria-label="Mobile navigation"
						className={`${menuOpen ? "flex" : "hidden"} max-h-[calc(100dvh-7rem)] w-full flex-col gap-3 overflow-y-auto text-sm min-[901px]:hidden`}
					>
						{NAV_GROUPS.filter((group) => group.items.some((item) => item.ready)).map(
							(group) => (
								<div key={group.label} className="flex flex-col">
									<span className="eyebrow">{group.label}</span>
									{group.items
										.filter((item) => item.ready)
										.map((item) => {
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
							),
						)}
					</nav>
				</header>
				<main
					id="main-content"
					tabIndex={-1}
					className="flex min-w-0 flex-col gap-4 px-5 pt-5 pb-44 outline-none"
				>
					{children}
				</main>
			</div>
			<GlobalSearch />
		</div>
	);
}
