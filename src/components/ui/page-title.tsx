import type { ReactNode } from "react";

/**
 * The top of a working page: a small label, the page title (the page's one h1), an optional
 * description and an optional aside such as a badge or a control. Only Home has the green band.
 */
export function PageTitle({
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
		<header className="flex flex-wrap items-end justify-between gap-3">
			<div className={`min-w-0 space-y-1 ${mono ? "max-w-3xl" : "max-w-prose"}`}>
				<p className="eyebrow">{eyebrow}</p>
				<h1 className={mono ? "break-all font-mono text-xl" : "text-2xl"}>{title}</h1>
				{children ? <div className="space-y-1 text-muted">{children}</div> : null}
			</div>
			{aside ? <div className="shrink-0">{aside}</div> : null}
		</header>
	);
}
