import type { ReactNode } from "react";

/**
 * The one card used across pages: a labelled section, an optional gold hairline for featured
 * cards, a body and an optional footer. Callers pass real content; the card never invents counts.
 */
export function Card({
	label,
	title,
	featured = false,
	className = "",
	footer,
	children,
}: {
	label: string;
	title?: ReactNode;
	featured?: boolean;
	className?: string;
	footer?: ReactNode;
	children: ReactNode;
}) {
	return (
		<section
			aria-label={label}
			className={`flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-sm transition hover:border-accent/60 ${className}`}
		>
			{featured && (
				<div aria-hidden="true" className="h-1 bg-linear-to-r from-accent to-hl" />
			)}
			<div className="flex flex-1 flex-col gap-4 p-5">
				{title && <h2 className="text-xl">{title}</h2>}
				{children}
			</div>
			{footer && (
				<footer className="border-t border-line bg-surface2 px-5 py-3">{footer}</footer>
			)}
		</section>
	);
}
