"use client";

import { createContext, type ReactNode, useContext } from "react";
import { Ico, type IconName } from "./ico";

/** What the shell knows about the current page. */
const PageMetaContext = createContext<{ icon: IconName }>({ icon: "info" });
export const PageMeta = PageMetaContext.Provider;

export interface PageCount {
	/** Only a number that is known to be complete. */
	n: ReactNode;
	label: string;
	tone?: "" | "warn" | "bad";
}

/**
 * The box at the top of a page. Its children must be direct children of the page (`.view`), so a
 * page returns a fragment: `<><PageHead …/><Split …/></>`.
 */
export function PageHead({
	title,
	count,
	aside,
	strip,
	children,
}: {
	title: ReactNode;
	count?: PageCount;
	/** One `Tag`, `.chips` or `.btn` at the right end. */
	aside?: ReactNode;
	/** Key numbers along the bottom of the box. */
	strip?: { n: ReactNode; label: ReactNode }[];
	/** The one-paragraph description. */
	children?: ReactNode;
}) {
	const { icon } = useContext(PageMetaContext);
	return (
		<div className="head hb">
			<span className="tile fill">
				<Ico name={icon} />
			</span>
			<div>
				<h1>{title}</h1>
				{count ? (
					<div className="cn">
						<i className={count.tone ?? ""} />
						<span>
							<b>{count.n}</b> {count.label}
						</span>
					</div>
				) : null}
			</div>
			{children ? <p>{children}</p> : null}
			{aside}
			{strip ? (
				<div className="strip">
					{strip.map((item) => (
						<div key={String(item.label)}>
							<b>{item.n}</b>
							<span>{item.label}</span>
						</div>
					))}
				</div>
			) : null}
		</div>
	);
}
