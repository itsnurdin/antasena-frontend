import type { ReactNode } from "react";

/**
 * The deep-green band at the top of a page: a small label, the page title (the page's one h1),
 * an optional description and an optional aside such as a badge or a control.
 */
export function PageHero({
	eyebrow,
	title,
	mono = false,
	aside,
	children,
}: {
	eyebrow: string;
	title: ReactNode;
	/** For record names such as dataset and job ids: monospace, wrapping anywhere. */
	mono?: boolean;
	aside?: ReactNode;
	children?: ReactNode;
}) {
	return (
		<header className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-hl/40 bg-hero p-6 text-hero-ink shadow-sm">
			<div className={`min-w-0 space-y-2 ${mono ? "max-w-3xl" : "max-w-prose"}`}>
				<p className="font-mono text-[11.5px] uppercase tracking-[0.1em] opacity-80">
					{eyebrow}
				</p>
				<h1
					className={`text-hero-ink ${mono ? "break-all font-mono text-2xl" : "text-[28px]"}`}
				>
					{title}
				</h1>
				{children ? <div className="space-y-1 opacity-90">{children}</div> : null}
			</div>
			{aside ? <div className="shrink-0">{aside}</div> : null}
		</header>
	);
}
