import type { ReactNode } from "react";
import { RecordName } from "./record-name";

/**
 * The top of a page: the title (the page's one h1), an optional description and an optional aside
 * such as a badge or a control. `eyebrow` places a record (namespace, tier); a list page has none,
 * because the sidebar already says which group it is in.
 */
export function PageTitle({
	eyebrow,
	title,
	record = false,
	aside,
	children,
}: {
	eyebrow?: ReactNode;
	title: string;
	/** The title is a dataset or job id: its table name leads, and it may wrap anywhere. */
	record?: boolean;
	aside?: ReactNode;
	children?: ReactNode;
}) {
	return (
		<header className="flex flex-wrap items-end justify-between gap-3">
			<div className={`min-w-0 space-y-1 ${record ? "max-w-3xl" : "max-w-prose"}`}>
				{eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
				{record ? (
					<h1 aria-label={title} className="wrap-anywhere">
						<RecordName id={title} />
					</h1>
				) : (
					<h1>{title}</h1>
				)}
				{children ? <div className="space-y-1 text-muted">{children}</div> : null}
			</div>
			{aside ? <div className="shrink-0">{aside}</div> : null}
		</header>
	);
}
