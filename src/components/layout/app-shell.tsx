"use client";

import { ChevronLeft, ChevronRight, Menu, Moon, Sun, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { LilNurdinCompanion } from "@/components/companion/lil-nurdin";
import { currentHref, NAV_GROUPS, type NavItem } from "./nav-config";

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

function Logo() {
	return (
		<svg
			width="30"
			height="30"
			viewBox="0 0 32 32"
			fill="none"
			aria-hidden="true"
			className="shrink-0"
		>
			<rect width="32" height="32" rx="3" fill="#CAAA5B" />
			<path
				d="M6 25.5L16 6l10 19.5"
				stroke="#121B14"
				strokeWidth="3.4"
				strokeLinecap="round"
				strokeLinejoin="round"
			/>
			<path
				d="M9.6 20.2c2.1-2.7 4.4-2.7 6.4 0s4.3 2.7 6.4 0"
				stroke="#203D28"
				strokeWidth="2.6"
				strokeLinecap="round"
			/>
		</svg>
	);
}

function ThemeToggle() {
	const { resolvedTheme, setTheme } = useTheme();

	const dark = resolvedTheme === "dark";

	return (
		<button
			type="button"
			onClick={() => setTheme(dark ? "light" : "dark")}
			aria-label="Switch theme"
			className="inline-flex size-11 items-center justify-center rounded-md border border-line bg-surface text-ink hover:border-accent"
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
	// The button moves between the logo row and the foot of the rail, so it remounts on toggle.
	const sidebarButton = useRef<HTMLButtonElement>(null);
	const userToggled = useRef(false);
	useEffect(() => {
		if (!userToggled.current || collapsed === undefined) return;
		userToggled.current = false;
		sidebarButton.current?.focus();
	}, [collapsed]);
	const toggleSidebar = () => {
		userToggled.current = true;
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
	const toggleButton = (
		<button
			ref={sidebarButton}
			type="button"
			onClick={toggleSidebar}
			aria-expanded={!collapsed}
			aria-controls="main-navigation-list"
			aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
			title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
			className="inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-side-line text-side-fg hover:bg-side-hover"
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
				collapsed ? "grid-cols-[72px_minmax(0,1fr)]" : "grid-cols-[248px_minmax(0,1fr)]"
			}`}
		>
			<a
				href="#main-content"
				className="sr-only rounded-md bg-accent px-3 py-2 font-semibold text-accent-ink focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50"
			>
				Skip to main content
			</a>
			<aside
				aria-label="Main navigation"
				data-collapsed={collapsed ? "true" : "false"}
				className="sticky top-0 flex h-screen flex-col gap-2 overflow-y-auto overflow-x-hidden border-r border-side-line bg-side-bg px-2.5 py-3 text-side-fg max-[900px]:hidden"
			>
				<div
					className={`flex items-center gap-1 ${collapsed ? "justify-center" : "justify-between"}`}
				>
					<Link
						href="/home"
						className={`flex min-w-0 items-center gap-2.5 px-1 pb-3 ${collapsed ? "justify-center" : ""}`}
					>
						<Logo />
						<span className={collapsed ? "sr-only" : "flex flex-col leading-tight"}>
							<b className="font-mono text-sm tracking-[0.14em]">ANTASENA</b>
							<small className="text-xs text-side-mute">
								DCI Indonesia · Data Platform
							</small>
						</span>
					</Link>
					{!collapsed && toggleButton}
				</div>
				<nav
					id="main-navigation-list"
					className={`flex flex-col ${collapsed ? "gap-2" : "gap-3"}`}
				>
					{NAV_GROUPS.filter((group) => group.items.some((item) => item.ready)).map(
						(group) => (
							<div key={group.label} className="flex flex-col gap-0.5">
								<div
									className={
										collapsed
											? "mx-3 border-t border-side-line"
											: "px-2.5 pb-0.5 font-mono text-[11px] uppercase tracking-[0.1em] text-side-mute"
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
												className={`flex items-center rounded-md text-left font-medium hover:bg-side-hover ${
													collapsed
														? "mx-auto size-11 justify-center"
														: "gap-2.5 px-2.5 py-1.5"
												} ${active ? "bg-side-act font-bold text-side-act-fg" : ""}`}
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
						<summary className="cursor-pointer py-1 font-mono text-[11px] uppercase tracking-[0.1em]">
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
					<div className="mt-auto flex justify-center pt-2">{toggleButton}</div>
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
				<header className="sticky top-0 z-10 flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-b border-line bg-bg px-5 py-2">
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
					<span className="mr-auto rounded-sm bg-warn-soft px-2 py-0.5 font-mono text-[11px] text-warn">
						Antasena workspace
					</span>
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
		</div>
	);
}
