"use client";

import Link from "next/link";
import {
	type AssistantSource,
	type BriefSection,
	type DatasetBrief,
	safeAppLink,
} from "@/lib/assistant-api";
import { answerParts, citedNumbers } from "@/lib/citations";

const SECTION_LABELS: Record<BriefSection["name"], string> = {
	declaration: "Table definition",
	privacy: "Privacy labels",
	contract: "Data contract",
	quality: "Declared quality rules",
	lineage: "Lineage neighbours",
	semantics: "Durin semantics",
	clickhouse: "ClickHouse facts",
};

const STATUS_LABELS: Record<BriefSection["status"], string> = {
	available: "shared",
	unavailable: "unavailable",
	not_declared: "not declared",
};

/** The answer with `[n]` turned into links to the cited source. Invented numbers are flagged. */
export function AnswerText({ answer, sources }: { answer: string; sources?: AssistantSource[] }) {
	return (
		<p className="whitespace-pre-wrap [overflow-wrap:anywhere]">
			{answerParts(answer, sources).map((part, index) => {
				const key = `${index}-${part.kind}`;
				if (part.kind === "text") return <span key={key}>{part.text}</span>;
				if (part.kind === "unverified")
					return (
						<span
							key={key}
							className="rounded-sm bg-bad-soft px-0.5 text-xs"
							title="This number does not match a source that was sent"
						>
							{part.text} (unverified)
						</span>
					);
				const link = safeAppLink(part.source.link);
				const label = `[${part.n}]`;
				return link ? (
					<Link
						key={key}
						href={link}
						className="align-super text-[10px] font-semibold link"
						title={part.source.title}
					>
						{label}
					</Link>
				) : (
					<span
						key={key}
						className="align-super text-[10px] font-semibold"
						title={part.source.title}
					>
						{label}
					</span>
				);
			})}
		</p>
	);
}

function count(value: unknown): number | null {
	return Array.isArray(value) ? value.length : null;
}

/** One line per section: what kind of facts went to the model, never the values themselves. */
function sectionSummary(section: BriefSection): string {
	const facts = section.facts;
	switch (section.name) {
		case "declaration": {
			const columns = count(facts.columns);
			return columns === null ? "" : `${columns} columns`;
		}
		case "privacy": {
			const labels = facts.column_labels;
			const labelled = labels && typeof labels === "object" ? Object.keys(labels).length : 0;
			const classification =
				typeof facts.classification === "string" ? facts.classification : "none";
			return `classification ${classification}, ${labelled} labelled columns`;
		}
		case "quality": {
			const checks = count(facts.checks);
			return checks === null ? "" : `${checks} declared rules`;
		}
		case "lineage": {
			const up = count(facts.upstream) ?? 0;
			const down = count(facts.downstream) ?? 0;
			return `${up} upstream, ${down} downstream`;
		}
		case "semantics": {
			const terms = count(facts.glossary_terms);
			return terms === null ? "" : `${terms} glossary terms`;
		}
		default:
			return "";
	}
}

/** "What was shared": the numbered sources and the dataset sections with their status. */
export function SharedContext({
	sources,
	brief,
	sha256,
	answer,
}: {
	sources?: AssistantSource[];
	brief?: DatasetBrief | null;
	sha256?: string | null;
	answer: string;
}) {
	if (!sources?.length && !brief) return null;
	const cited = new Set(citedNumbers(answer, sources));
	return (
		<details className="mt-2 rounded-md border border-line p-2 text-xs">
			<summary className="cursor-pointer font-medium">
				What was shared ({sources?.length ?? 0} sources
				{cited.size ? `, ${cited.size} cited` : ""})
			</summary>
			{sources && sources.length > 0 && (
				<ol className="mt-2 space-y-1" aria-label="Sources sent with this question">
					{sources.map((source) => {
						const link = safeAppLink(source.link);
						return (
							<li key={source.n} className="[overflow-wrap:anywhere]">
								<span className={cited.has(source.n) ? "font-semibold" : ""}>
									[{source.n}]
								</span>{" "}
								{link ? (
									<Link className="link" href={link}>
										{source.title}
									</Link>
								) : (
									source.title
								)}{" "}
								<span className="text-muted">({source.kind})</span>
							</li>
						);
					})}
				</ol>
			)}
			{brief && (
				<div className="mt-2">
					<p className="font-medium [overflow-wrap:anywhere]">
						Dataset {brief.table_id} · namespace {brief.namespace}
					</p>
					<ul className="mt-1 space-y-0.5" aria-label="Dataset context sections">
						{brief.sections.map((section) => {
							const summary = sectionSummary(section);
							return (
								<li key={section.name}>
									{SECTION_LABELS[section.name] ?? section.name}:{" "}
									<span
										className={
											section.status === "available" ? "" : "text-muted"
										}
									>
										{STATUS_LABELS[section.status]}
									</span>
									{section.status === "available" && summary
										? ` · ${summary}`
										: ""}
								</li>
							);
						})}
					</ul>
					<p className="mt-1 text-muted">
						Privacy is shared as declared labels only. Rationale, reader roles, policies
						and data values are never sent.
					</p>
				</div>
			)}
			{sha256 && (
				<p className="mt-2 text-muted [overflow-wrap:anywhere]">
					Context fingerprint (SHA-256, also in the audit log):{" "}
					<code>{sha256.slice(0, 16)}…</code>
				</p>
			)}
		</details>
	);
}
