"use client";

import { createContext, type ReactNode, useContext } from "react";
import { RecordName } from "./record-name";

/** The icon of the current page in the menu. The shell provides it. */
const PageIconContext = createContext<ReactNode>(null);
export const PageIcon = PageIconContext.Provider;

/**
 * The box at the top of a page: the title (the page's one h1) with the icon the menu shows for it,
 * an optional `count` of what the page lists, a description and an optional aside such as a control.
 * `eyebrow` places a record (namespace, tier); a list page has none, because the sidebar already
 * says which area it is in.
 */
export function PageTitle({
	eyebrow,
	title,
	record = false,
	count,
	aside,
	children,
}: {
	eyebrow?: ReactNode;
	title: string;
	/** The title is a dataset or job id: its table name leads, and it may wrap anywhere. */
	record?: boolean;
	/** Only a number that is known to be complete. */
	count?: ReactNode;
	aside?: ReactNode;
	children?: ReactNode;
}) {
	const icon = useContext(PageIconContext);
	return (
		<header className="card flex flex-wrap items-center gap-x-5 gap-y-3 px-4 py-3">
			<div className="flex min-w-0 items-center gap-3">
				{icon ? (
					<span
						aria-hidden="true"
						className="grid size-11 shrink-0 place-items-center rounded-md bg-hl text-[#121b14]"
					>
						{icon}
					</span>
				) : null}
				<div className="min-w-0">
					{eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
					{record ? (
						<h1 aria-label={title} className="wrap-anywhere">
							<RecordName id={title} />
						</h1>
					) : (
						<h1>{title}</h1>
					)}
					{count ? <p className="text-xs text-muted">{count}</p> : null}
				</div>
			</div>
			{children ? (
				<div
					className={`min-w-0 space-y-1 text-muted ${
						record
							? "w-full"
							: "max-w-prose flex-1 basis-80 min-[1100px]:border-l min-[1100px]:border-line min-[1100px]:pl-5"
					}`}
				>
					{children}
				</div>
			) : null}
			{aside ? <div className="ml-auto shrink-0">{aside}</div> : null}
		</header>
	);
}
