"use client";

import { Moon, Sun } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import type { ReactNode } from "react";
import { LilNurdinCompanion } from "@/components/companion/lil-nurdin";
import { NAV_GROUPS } from "./nav-config";

function Logo() {
	return (
		<svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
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
			className="inline-flex size-8 items-center justify-center rounded-md border border-line bg-surface text-ink hover:border-accent"
		>
			<span className="dark:hidden">
				<Sun size={15} />
			</span>
			<span className="hidden dark:inline-flex">
				<Moon size={15} />
			</span>
		</button>
	);
}

export function AppShell({ children }: { children: ReactNode }) {
	const pathname = usePathname();
	return (
		<div className="grid min-h-screen grid-cols-[248px_minmax(0,1fr)] max-[900px]:grid-cols-1">
			<aside
				aria-label="Main navigation"
				className="sticky top-0 flex h-screen flex-col gap-2 overflow-y-auto border-r border-side-line bg-side-bg px-2.5 py-3 text-side-fg max-[900px]:hidden"
			>
				<Link href="/catalog" className="flex items-center gap-2.5 px-1 pb-3">
					<Logo />
					<span className="flex flex-col leading-tight">
						<b className="font-mono text-sm tracking-[0.14em]">ANTASENA</b>
						<small className="text-[11px] text-side-mute">
							DCI Indonesia · Data Platform
						</small>
					</span>
				</Link>
				<nav className="flex flex-col gap-3">
					{NAV_GROUPS.map((group) => (
						<div key={group.label} className="flex flex-col gap-0.5">
							<div className="px-2.5 pb-0.5 font-mono text-[11px] uppercase tracking-[0.1em] text-side-mute">
								{group.label}
							</div>
							{group.items.map((item) => {
								const active = item.ready && pathname.startsWith(item.href);
								const base =
									"flex items-center gap-2.5 rounded-sm px-2.5 py-1.5 text-left";
								const Icon = item.icon;
								if (!item.ready) {
									return (
										<span
											key={item.href}
											aria-disabled="true"
											title="Designed in the mockup, not built yet"
											className={`${base} cursor-not-allowed text-side-mute`}
										>
											<Icon size={16} />
											<span className="truncate">{item.label}</span>
										</span>
									);
								}
								return (
									<Link
										key={item.href}
										href={item.href}
										aria-current={active ? "page" : undefined}
										className={`${base} font-medium hover:bg-side-hover ${
											active ? "bg-side-act font-bold text-side-act-fg" : ""
										}`}
									>
										<Icon size={16} />
										<span className="truncate">{item.label}</span>
									</Link>
								);
							})}
						</div>
					))}
				</nav>
			</aside>
			<div className="flex min-w-0 flex-col">
				<header className="sticky top-0 z-10 flex items-center justify-end gap-2 border-b border-line bg-bg px-5 py-2">
					<span className="mr-auto rounded-sm bg-warn-soft px-2 py-0.5 font-mono text-[11px] text-warn">
						Antasena workspace
					</span>
					<nav
						aria-label="Mobile navigation"
						className="flex max-w-[65vw] gap-3 overflow-x-auto text-[12px] min-[901px]:hidden"
					>
						{NAV_GROUPS.flatMap((group) => group.items)
							.filter((item) => item.ready)
							.map((item) => (
								<Link
									key={item.href}
									href={item.href}
									aria-current={
										pathname.startsWith(item.href) ? "page" : undefined
									}
									className="whitespace-nowrap text-accent"
								>
									{item.label}
								</Link>
							))}
					</nav>
					<ThemeToggle />
					<LilNurdinCompanion />
				</header>
				<main className="flex min-w-0 flex-col gap-4 px-5 py-5">{children}</main>
			</div>
		</div>
	);
}
