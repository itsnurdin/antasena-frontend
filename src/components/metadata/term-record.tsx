import Link from "next/link";
import type { ReactNode } from "react";
import { Detail, type RailItem, SectionRail } from "@/components/portal/split";
import { Breakable } from "@/components/ui/breakable";

export interface Fact {
	label: string;
	value: ReactNode;
}

function Facts({ rows }: { rows: Fact[] }) {
	return (
		<dl className="list">
			{rows.map(({ label, value }) => (
				<div key={label}>
					<dt className="muted w-[130px] flex-none wrap-anywhere">
						<Breakable text={label} />
					</dt>
					<dd className="grow wrap-anywhere">{value}</dd>
				</div>
			))}
		</dl>
	);
}

/** A value the reader has to know is missing. */
export function Absent({ children = "Not declared" }: { children?: ReactNode }) {
	return <span className="muted">{children}</span>;
}

/** A link in the form of a small button, or its text while the other page is not known to exist. */
export function Ref({ href, children }: { href?: string; children: ReactNode }) {
	return href ? (
		<Link href={href} scroll={false} className="btn sm">
			{children}
		</Link>
	) : (
		<span className="btn sm pointer-events-none border-dashed text-muted">{children}</span>
	);
}

const SECTIONS: RailItem[] = [
	{ id: "term-definition", label: "Definition", icon: "info" },
	{ id: "term-summary", label: "Summary", icon: "summary" },
	{ id: "term-usage", label: "Usage", icon: "use" },
];

/** The strip beside a term: `proposed` adds the section about its proposal. */
export function TermRail({ proposed = false }: { proposed?: boolean }) {
	return (
		<SectionRail
			items={
				proposed
					? [...SECTIONS, { id: "term-proposed", label: "Proposed", icon: "reviews" }]
					: SECTIONS
			}
		/>
	);
}

/** One term, declared or proposed, in the same sections. */
export function TermRecord({
	name,
	id,
	tags,
	definition,
	summary,
	usageTitle,
	usage,
	proposed,
	children,
}: {
	name: string;
	id: string;
	tags: ReactNode;
	definition: string;
	summary: Fact[];
	usageTitle: string;
	usage: Fact[];
	proposed?: Fact[];
	/** How this term can change. */
	children: ReactNode;
}) {
	return (
		<Detail
			icon="glossary"
			title={name}
			tags={tags}
			actions={
				<div>
					<div className="muted mono">{id}</div>
				</div>
			}
			sections
		>
			<div id="term-definition">
				<h3>Definition</h3>
				<p>{definition}</p>
			</div>
			<div id="term-summary">
				<h3>Summary</h3>
				<Facts rows={summary} />
			</div>
			<div id="term-usage">
				<h3>{usageTitle}</h3>
				<Facts rows={usage} />
			</div>
			{proposed ? (
				<div id="term-proposed">
					<h3>Proposed</h3>
					<Facts rows={proposed} />
				</div>
			) : null}
			<p className="muted">{children}</p>
		</Detail>
	);
}
