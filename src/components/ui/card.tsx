import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * The one card used across pages: a labelled section, a body and an optional footer. With an icon
 * the title stands in a header of its own, with one line that sums the card up and a state beside
 * it. Callers pass real content; the card never invents counts.
 */
export function Card({
	label,
	title,
	icon: Icon,
	summary,
	aside,
	tone,
	className = "",
	footer,
	children,
}: {
	label: string;
	title?: ReactNode;
	icon?: LucideIcon;
	summary?: ReactNode;
	aside?: ReactNode;
	/** Colours the icon when the card reports something that needs a person. */
	tone?: "bad";
	className?: string;
	footer?: ReactNode;
	children: ReactNode;
}) {
	return (
		<section
			aria-label={label}
			className={`flex min-w-0 flex-col overflow-hidden card ${className}`}
		>
			{Icon ? (
				<header className="flex items-center gap-3 border-b border-line px-5 py-3">
					<span
						aria-hidden="true"
						className={`grid size-9 shrink-0 place-items-center rounded-md ${tone === "bad" ? "bg-bad-soft text-bad" : "bg-accent-soft text-accent"}`}
					>
						<Icon size={18} />
					</span>
					<div className="min-w-0 flex-1">
						<h2>{title}</h2>
						{summary ? <div className="text-xs text-muted">{summary}</div> : null}
					</div>
					{aside}
				</header>
			) : null}
			<div className="flex flex-1 flex-col gap-4 p-5">
				{title && !Icon ? <h2>{title}</h2> : null}
				{children}
			</div>
			{footer && (
				<footer className="border-t border-line bg-surface2 px-5 py-3">{footer}</footer>
			)}
		</section>
	);
}
