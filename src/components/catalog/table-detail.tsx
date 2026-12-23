"use client";

import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { accessDeniedMessage, isNotFound, isRetryable } from "@/lib/access-error";
import { catalogApi } from "@/lib/api";
import { formatBytes, formatCount } from "@/lib/format";
import type { CatalogEntry } from "@/lib/types";
import { JobLink } from "../jobs/job-link";
import { AskLilNurdin } from "./ask-lil-nurdin";
import { DriftTag, Tag, TierTag, UndeclaredTag } from "./badges";
import { LineageTab } from "./lineage-tab";
import { CatalogMetadataTab, OverviewTab } from "./metadata-tabs";

const TABS = [
	["overview", "Overview"],
	["columns", "Columns"],
	["lineage", "Lineage"],
	["erd", "ERD"],
	["quality", "Quality"],
	["drift", "Drift"],
	["governance", "Governance"],
	["usage", "Usage"],
	["access", "Access"],
] as const;
type TabId = (typeof TABS)[number][0];

function asTab(value: string | null | undefined): TabId {
	return TABS.find(([key]) => key === value)?.[0] ?? "overview";
}

function KeyValues({ rows }: { rows: [string, React.ReactNode][] }) {
	return (
		<dl className="divide-y divide-line rounded-md border border-line">
			{rows.map(([key, value]) => (
				<div key={key} className="flex gap-3 px-3 py-2">
					<dt className="w-40 shrink-0 text-muted">{key}</dt>
					<dd className="min-w-0 grow break-words">{value}</dd>
				</div>
			))}
		</dl>
	);
}

/** Two lines until asked for. The toggle appears only when text is actually cut off. */
function Description({ text }: { text: string }) {
	const id = useId();
	const paragraph = useRef<HTMLParagraphElement>(null);
	const [open, setOpen] = useState(false);
	const [overflows, setOverflows] = useState(false);
	useEffect(() => {
		const node = paragraph.current;
		// Measured while clamped only: an open paragraph never overflows.
		if (!node || open) return;
		// Without layout (no height to measure), length stands in.
		const measure = () =>
			setOverflows(
				node.clientHeight ? node.scrollHeight > node.clientHeight + 1 : text.length > 160,
			);
		measure();
		if (typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(measure);
		observer.observe(node);
		return () => observer.disconnect();
	}, [text, open]);
	return (
		<div>
			<p
				ref={paragraph}
				id={id}
				className={`break-words text-muted ${open ? "" : "line-clamp-2"}`}
			>
				{text}
			</p>
			{overflows ? (
				<button
					type="button"
					aria-expanded={open}
					aria-controls={id}
					onClick={() => setOpen(!open)}
					className="inline-flex min-h-6 items-center text-xs font-semibold text-accent underline hover:decoration-2 max-[1100px]:min-h-11"
				>
					{open ? "Less" : "More"}
					<span className="sr-only"> description</span>
				</button>
			) : null}
		</div>
	);
}

function ColumnsTab({ entry }: { entry: CatalogEntry }) {
	if (entry.columns.length === 0) {
		return <p className="text-muted">This spec does not declare columns.</p>;
	}
	return (
		<div className="overflow-x-auto rounded-md border border-line">
			<table className="metadata-table">
				<thead>
					<tr>
						<th scope="col">Column</th>
						<th scope="col">Type</th>
						<th scope="col">Description</th>
					</tr>
				</thead>
				<tbody>
					{entry.columns.map((column) => (
						<tr key={column.name}>
							<td className="font-mono text-[12.5px]">{column.name}</td>
							<td className="break-words font-mono text-[12px] text-muted">
								{column.declared_type || column.live_type || "-"}
							</td>
							<td>{column.comment || <span className="text-muted">-</span>}</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

function DriftTab({ entry }: { entry: CatalogEntry }) {
	if (!entry.live.exists) {
		return (
			<p className="text-muted">
				Live column comparison is unavailable; physical table existence has not been
				verified.
			</p>
		);
	}
	return (
		<div className="flex flex-col gap-3">
			<div>
				{entry.drift_count ? (
					<Tag tone="warn">{entry.drift_count} difference(s)</Tag>
				) : entry.columns.length > 0 &&
					entry.columns.every((column) => column.drift === "ok") ? (
					<Tag tone="ok">Declared columns match ClickHouse</Tag>
				) : (
					<Tag>Column comparison incomplete</Tag>
				)}
			</div>
			<div className="overflow-x-auto rounded-md border border-line">
				<table className="metadata-table">
					<thead>
						<tr>
							<th scope="col">Column</th>
							<th scope="col">Spec (morax)</th>
							<th scope="col">Live (ClickHouse)</th>
							<th scope="col">Status</th>
						</tr>
					</thead>
					<tbody>
						{entry.columns.map((column) => (
							<tr key={column.name}>
								<td className="font-mono text-[12.5px]">{column.name}</td>
								<td className="break-all font-mono text-[12px] text-muted">
									{column.declared_type || "-"}
								</td>
								<td className="break-all font-mono text-[12px] text-muted">
									{column.live_type ?? "-"}
								</td>
								<td>
									<DriftTag status={column.drift} />
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			<p className="text-[12px] text-muted">
				The spec is the intent and ClickHouse is the reality. Differences are shown, never
				fixed automatically. A fix is a change request.
			</p>
		</div>
	);
}

function GovernanceTab({ entry }: { entry: CatalogEntry }) {
	const metadata = entry.openmetadata;

	return (
		<div className="flex flex-col gap-4">
			<div>
				<h3 className="mb-2 text-sm font-semibold text-ink">Morax Governance</h3>

				<KeyValues
					rows={[
						["Owner", entry.owner || "-"],
						["Namespace", entry.namespace],
						["Classification", entry.pii_classification ?? "not stated"],
						["PII rationale", entry.pii_rationale ?? "-"],
						["Retention (TTL)", entry.ttl_rule ?? "none declared"],
						["TTL rationale", entry.ttl_rationale ?? "-"],
						[
							"Provenance",
							entry.federated === null
								? "Not declared"
								: entry.federated
									? "Federated (spreadsheet or manual)"
									: "Recorded system",
						],
						[
							"Produced by",
							entry.producer ? (
								<JobLink key="job" id={entry.producer} />
							) : (
								"No producer mapping supplied"
							),
						],
						[
							entry.source_path.startsWith("metadata-service:")
								? "Metadata source"
								: "Spec file",
							<code key="p" className="font-mono text-[12px]">
								{entry.source_path}
							</code>,
						],
					]}
				/>
			</div>

			<div>
				<h3 className="mb-2 text-sm font-semibold text-ink">Durin catalog</h3>

				{metadata ? (
					<KeyValues
						rows={[
							["Description", metadata.description || "-"],
							[
								"Owners",
								metadata.owners.length
									? metadata.owners.join(", ")
									: "Not assigned",
							],
							[
								"Tags",
								metadata.tags.length ? (
									<div key="metadata-tags" className="flex flex-wrap gap-1.5">
										{metadata.tags.map((tag) => (
											<Tag key={tag} tone="info">
												{tag}
											</Tag>
										))}
									</div>
								) : (
									"No tags assigned"
								),
							],
							[
								"Fully qualified name",
								<code key="fqn" className="break-all font-mono text-[12px]">
									{metadata.fqn}
								</code>,
							],
						]}
					/>
				) : (
					<div className="rounded-md border border-line bg-surface px-3 py-3 text-sm text-muted">
						Durin catalog information is not available for this table. The catalog
						continues to use Morax specifications.
					</div>
				)}
			</div>

			{entry.query ? (
				<pre className="overflow-x-auto rounded-md bg-code-bg p-3 font-mono text-[12px] text-code-ink">
					{entry.query}
				</pre>
			) : null}
		</div>
	);
}

export function TableDetail({
	id,
	onOpen,
	initialTab,
	tab: givenTab,
	onTab,
	onClose,
	focusOnLoad = false,
}: {
	id: string;
	onOpen: (id: string) => void;
	/** First tab when the component keeps the tab itself. */
	initialTab?: string | null;
	/** With `onTab`, the tab is owned by the caller (the catalog keeps it in the address). */
	tab?: string | null;
	onTab?: (tab: TabId) => void;
	/** Shows a Close button on wide screens, where the list stays beside the detail. */
	onClose?: () => void;
	/** Move focus to the loaded dataset (or its error) once. Set only for a user selection. */
	focusOnLoad?: boolean;
}) {
	const tabsId = useId();
	const [ownTab, setOwnTab] = useState<TabId>(() => asTab(initialTab));
	const tab = onTab ? asTab(givenTab) : ownTab;
	const setTab = onTab ?? setOwnTab;
	const query = useQuery({ queryKey: ["table", id], queryFn: () => catalogApi.table(id) });

	// After a selection, keyboard and screen-reader users land on the result, which may be
	// below the list on a narrow screen. Deep links and reloads leave focus alone.
	const target = useRef<HTMLElement>(null);
	const focused = useRef(false);
	const settled = !query.isPending;
	useEffect(() => {
		if (!focusOnLoad || !settled || focused.current) return;
		focused.current = true;
		target.current?.focus();
	}, [focusOnLoad, settled]);

	const close = onClose ? (
		<button
			type="button"
			aria-label="Close dataset"
			title="Close dataset"
			onClick={onClose}
			className="grid size-8 shrink-0 place-items-center rounded-md text-muted hover:bg-surface2 hover:text-ink max-[1100px]:hidden"
		>
			<X size={18} aria-hidden="true" />
		</button>
	) : null;

	if (query.isPending)
		return (
			<div className="rounded-lg border border-line bg-surface p-4">
				<div className="flex items-start justify-between gap-3">
					<p className="min-w-0 break-all font-mono text-lg">{id}</p>
					{close}
				</div>
				<LoadingSkeleton label={`Loading ${id}…`} className="mt-3" />
			</div>
		);
	if (query.isError) {
		const missing = isNotFound(query.error);
		return (
			<div className="flex items-start justify-between gap-3 rounded-lg border border-line bg-surface p-4">
				<div
					ref={(node) => {
						target.current = node;
					}}
					role="alert"
					tabIndex={-1}
					className="min-w-0"
				>
					<p className={`break-words ${missing ? "text-ink" : "text-bad"}`}>
						{missing
							? `${id} is not in the catalog. It may have been renamed or removed.`
							: (accessDeniedMessage(query.error, id) ??
								`Could not load ${id}: ${query.error.message}`)}
					</p>
					{isRetryable(query.error) ? (
						<button
							type="button"
							className="mt-2 text-accent underline"
							onClick={() => void query.refetch()}
						>
							Retry
						</button>
					) : null}
				</div>
				{close}
			</div>
		);
	}
	const entry = query.data;
	return (
		<section
			aria-labelledby={`${tabsId}-title`}
			className="flex min-w-0 flex-col rounded-lg border border-line bg-surface motion-safe:animate-[fade-in_150ms_ease-out]"
		>
			<header className="flex flex-col gap-1.5 border-b border-line px-4 py-3">
				<div className="flex items-start justify-between gap-3">
					<h2
						ref={(node) => {
							target.current = node;
						}}
						id={`${tabsId}-title`}
						tabIndex={-1}
						className="min-w-0 break-all font-mono text-lg outline-none focus-visible:ring-2 focus-visible:ring-accent"
					>
						{entry.id}
					</h2>
					{close}
				</div>
				<Description text={entry.description || "No description in the spec."} />
				<div className="flex flex-wrap gap-1.5 pt-1">
					<TierTag tier={entry.tier} />
					<Tag tone="info">{entry.kind.replaceAll("_", " ")}</Tag>
					{entry.federated ? <Tag tone="info">federated</Tag> : null}
					{entry.declared === false ? <UndeclaredTag /> : null}
					{entry.has_pii ? <Tag tone="warn">PII</Tag> : null}
					{entry.example ? <Tag>example</Tag> : null}
					{entry.openmetadata?.tags.map((tag) => (
						<Tag key={tag} tone="info">
							{tag}
						</Tag>
					))}
					{entry.live.rows !== null ? (
						<Tag>{formatCount(entry.live.rows)} rows</Tag>
					) : null}
					{entry.live.bytes !== null ? <Tag>{formatBytes(entry.live.bytes)}</Tag> : null}
					{entry.engine ? <Tag>{entry.engine}</Tag> : null}
				</div>
				<div className="flex flex-wrap items-center gap-x-4 gap-y-1">
					<AskLilNurdin id={entry.id} />
					{entry.producer ? (
						<Link
							href={`/jobs/${encodeURIComponent(entry.producer)}`}
							className="text-xs font-semibold text-accent hover:underline"
						>
							Producer job
						</Link>
					) : null}
					{entry.source_path.startsWith("resources/") ? (
						<Link
							href={`/tables/${encodeURIComponent(entry.id)}`}
							className="text-xs font-semibold text-accent hover:underline"
						>
							Table definition
						</Link>
					) : null}
				</div>
			</header>
			<div
				role="tablist"
				aria-label="Dataset details"
				className="flex flex-wrap border-b border-line px-1 text-[13px]"
			>
				{TABS.map(([tabId, label]) => (
					<button
						key={tabId}
						type="button"
						role="tab"
						aria-selected={tab === tabId}
						id={`${tabsId}-${tabId}`}
						aria-controls={`${tabsId}-panel`}
						tabIndex={tab === tabId ? 0 : -1}
						onKeyDown={(event) => {
							const index = TABS.findIndex(([key]) => key === tabId);
							const next =
								event.key === "ArrowRight"
									? (index + 1) % TABS.length
									: event.key === "ArrowLeft"
										? (index + TABS.length - 1) % TABS.length
										: event.key === "Home"
											? 0
											: event.key === "End"
												? TABS.length - 1
												: null;
							if (next === null) return;
							event.preventDefault();
							setTab(TABS[next][0]);
							event.currentTarget.parentElement
								?.querySelectorAll<HTMLButtonElement>("[role=tab]")
								[next]?.focus();
						}}
						onClick={() => setTab(tabId)}
						className={`whitespace-nowrap border-b-2 px-[5px] py-2.5 min-[1400px]:px-2.5 ${
							tab === tabId
								? "border-hl font-bold text-ink"
								: "border-transparent text-muted hover:text-ink"
						}`}
					>
						{label}
						{tabId === "drift" && entry.drift_count ? ` (${entry.drift_count})` : ""}
					</button>
				))}
			</div>
			<div
				className="p-4"
				role="tabpanel"
				id={`${tabsId}-panel`}
				aria-labelledby={`${tabsId}-${tab}`}
			>
				{tab === "overview" ? <OverviewTab entry={entry} /> : null}
				{(["erd", "quality", "usage", "access"] as const).map((key) =>
					tab === key ? <CatalogMetadataTab key={key} id={entry.id} tab={key} /> : null,
				)}
				{tab === "columns" ? <ColumnsTab entry={entry} /> : null}
				{tab === "lineage" ? <LineageTab id={entry.id} onOpen={onOpen} /> : null}
				{tab === "drift" ? <DriftTab entry={entry} /> : null}
				{tab === "governance" ? <GovernanceTab entry={entry} /> : null}
			</div>
		</section>
	);
}
