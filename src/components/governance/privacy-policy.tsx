import Link from "next/link";
import { useRef, useState } from "react";
import { Detail } from "@/components/portal/split";
import { Tag } from "@/components/portal/tag";
import { Breakable } from "@/components/ui/breakable";
import { ExamplesToggle } from "@/components/ui/filters";
import { LoadError } from "@/components/ui/load-error";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { useListPlace } from "@/lib/list-place";
import { parseSort, type SortColumns, sortRows } from "@/lib/sort";
import type { PrivacyEntry } from "@/lib/spec-types";
import { useUrlFilters, useUrlSearch } from "@/lib/use-url-filters";
import { canReveal, policyMethod, ttlText, UNDECLARED, withoutPii } from "./pii-policy";
import { Choose, Find, RowNote } from "./record-list";

const SORT_COLUMNS: SortColumns<PrivacyEntry> = {
	id: (entry) => entry.id,
	classification: (entry) => entry.classification ?? UNDECLARED,
	role: (entry) => entry.reader_role,
};
const SORTS = [
	{ value: "id", label: "Name, A to Z" },
	{ value: "-id", label: "Name, Z to A" },
	{ value: "classification", label: "Classification" },
	{ value: "role", label: "Reader role" },
];

/** Every column that Morax declares as PII, and how it is kept. */
export function ColumnPolicy({
	panelId,
	entries,
	note,
	error,
	onRetry,
	namespace,
	includeExample,
	onIncludeExample,
	onReveal,
}: {
	panelId: string;
	entries?: PrivacyEntry[];
	note?: string;
	error: unknown;
	onRetry: () => void;
	namespace: string | null;
	includeExample: boolean;
	onIncludeExample: (checked: boolean) => void;
	onReveal: (column: string) => void;
}) {
	const { get, set } = useUrlFilters();
	const [search, setSearch] = useUrlSearch();
	const query = search.trim().toLowerCase();
	const counts = new Map<string, number>();
	for (const entry of entries ?? []) {
		const key = entry.classification ?? UNDECLARED;
		counts.set(key, (counts.get(key) ?? 0) + 1);
	}
	// Only an offered value counts; anything else in the address means no filter.
	const classification = counts.has(get("classification")) ? get("classification") : "";
	const sort = parseSort(get("sort"), SORT_COLUMNS);
	const filtered = Boolean(query || classification || sort);
	const [open, setOpen] = useState(filtered);
	const shown = open || filtered;

	if (!entries)
		return (
			<Detail icon="pii" title="Column policy" panelId={panelId}>
				{error ? (
					<LoadError
						title="Unable to load PII declarations"
						subject="Morax metadata"
						error={error}
						inPanel
						onRetry={onRetry}
					/>
				) : (
					<LoadingSkeleton label="Loading PII declarations..." />
				)}
			</Detail>
		);

	// Tables without PII would bury the rest, so they only answer a search or a filter.
	const wanted = entries.filter(
		(entry) =>
			(query || classification || !withoutPii(entry)) &&
			(!classification || (entry.classification ?? UNDECLARED) === classification) &&
			[entry.id, entry.namespace, entry.reader_role, ...entry.pii_columns].some((value) =>
				value?.toLowerCase().includes(query),
			),
	);
	const rows = sortRows(wanted, sort, SORT_COLUMNS);
	const quiet = entries.filter(withoutPii);
	const silent = quiet.filter((entry) => !entry.classification).length;

	return (
		<Detail
			icon="pii"
			title="Column policy"
			panelId={panelId}
			tags={
				<button
					type="button"
					className="btn sm -my-1"
					aria-expanded={shown}
					onClick={() => {
						if (filtered) {
							setSearch("");
							set({ classification: "", sort: "" });
						}
						setOpen(!shown);
					}}
				>
					{filtered ? "Clear filters" : "Filter"}
				</button>
			}
			head={
				<>
					{shown ? (
						<search className="pb form border-b border-line">
							<Find
								label="Search resources"
								placeholder="Search resources, PII columns or reader roles…"
								value={search}
								onChange={setSearch}
							/>
							<Choose
								label="Filter classification"
								none={`All classifications (${entries.length})`}
								value={classification}
								options={[...counts]
									.sort(([a], [b]) => a.localeCompare(b))
									.map(([value, count]) => ({
										value,
										label: `${value} (${count})`,
									}))}
								onChange={(value) => set({ classification: value })}
							/>
							<Choose
								label="Sort resources"
								none="Declared order"
								value={get("sort")}
								options={SORTS}
								onChange={(value) => set({ sort: value })}
							/>
							<ExamplesToggle checked={includeExample} onChange={onIncludeExample} />
						</search>
					) : null}
					<PolicyTable
						rows={rows}
						empty={
							filtered
								? "No resource matches this search and classification."
								: "No PII columns are declared."
						}
						namespace={namespace}
						onReveal={onReveal}
					/>
				</>
			}
		>
			<div className="muted">
				Method and TTL are read from the <span className="mono">pii</span> and{" "}
				<span className="mono">ttl</span> blocks in resource.yaml. This screen only explains
				the policy. No real values are shown.
			</div>
			{note ? (
				<p role="note" className="muted mt-2">
					{note}
				</p>
			) : null}
			{quiet.length && !query && !classification ? (
				<p className="muted mt-2">
					{`Not listed: ${quiet.length - silent} resources declared as "none"${
						silent ? ` and ${silent} without a declaration` : ""
					}. Search or filter to see them.`}
				</p>
			) : null}
		</Detail>
	);
}

function PolicyTable({
	rows,
	empty,
	namespace,
	onReveal,
}: {
	rows: PrivacyEntry[];
	empty: string;
	namespace: string | null;
	onReveal: (column: string) => void;
}) {
	const box = useRef<HTMLDivElement>(null);
	useListPlace(box, "PII declarations");
	return (
		<div className="tw" ref={box}>
			<table aria-label="PII declarations">
				<thead>
					<tr>
						<th scope="col">Column</th>
						<th scope="col">Method</th>
						<th scope="col">Masked preview</th>
						<th scope="col">Data TTL</th>
						<th scope="col">Access</th>
					</tr>
				</thead>
				<tbody>
					{rows.length ? null : <RowNote span={5}>{empty}</RowNote>}
					{rows.flatMap((entry) =>
						(entry.pii_columns.length ? entry.pii_columns : [null]).map((column) => (
							<PolicyRow
								key={`${entry.id}.${column ?? ""}`}
								entry={entry}
								column={column}
								mine={entry.namespace === namespace}
								onReveal={onReveal}
							/>
						)),
					)}
				</tbody>
			</table>
		</div>
	);
}

function PolicyRow({
	entry,
	column,
	mine,
	onReveal,
}: {
	entry: PrivacyEntry;
	/** Null when the resource names no PII column. */
	column: string | null;
	mine: boolean;
	onReveal: (column: string) => void;
}) {
	const method = policyMethod(entry.classification);
	return (
		<tr>
			<td>
				<div className="mono">
					<Link
						href={`/tables/${encodeURIComponent(entry.id)}`}
						aria-label={entry.id}
						className="hover:underline"
					>
						<Breakable text={entry.id} />
					</Link>
					{column ? (
						<>
							.<wbr />
							<Breakable text={column} />
						</>
					) : null}
				</div>
				<details>
					<summary className="muted cursor-pointer">
						{entry.namespace}
						{column ? "" : " · no PII column named"}
					</summary>
					<Declaration entry={entry} />
				</details>
			</td>
			<td>
				<Tag tone={method.tone}>{method.name}</Tag>
			</td>
			<td className="muted">{method.preview}</td>
			<td className={entry.ttl_rule ? undefined : "muted"}>{ttlText(entry.ttl_rule)}</td>
			<td>
				{entry.classification === "bronze_cleartext" ? (
					<span className="lock">
						{entry.reader_role
							? `through role ${entry.reader_role}`
							: "no reader role declared"}
					</span>
				) : !column || !canReveal(entry) ? (
					<span className="lock">nothing to reveal</span>
				) : mine ? (
					<button
						type="button"
						className="btn sm"
						aria-label={`Request reveal of ${entry.id}.${column}`}
						onClick={() => onReveal(`${entry.id}.${column}`)}
					>
						Request reveal
					</button>
				) : (
					<span className="lock">other namespace</span>
				)}
			</td>
		</tr>
	);
}

/** Everything else the resource declares about PII. */
function Declaration({ entry }: { entry: PrivacyEntry }) {
	const labeled = entry.labeled_columns
		.map((column) => `${column.name} (${column.labels.join(", ")})`)
		.join("; ");
	const facts: [string, string][] = [
		["Classification", entry.classification ?? "Not declared"],
		["Rationale", entry.rationale ?? "Not declared"],
		["Reader role", entry.reader_role ?? "Not declared"],
		["Retention rule", entry.ttl_rule ?? "Not declared"],
		["Column labels", labeled || "None"],
		["Kind", entry.kind],
		["Owner", entry.owner || "Not declared"],
		["Specification path", entry.source_path || "Not reported"],
	];
	return (
		<dl className="mt-2 grid grid-cols-[120px_minmax(0,1fr)] gap-x-3 gap-y-1">
			{facts.map(([label, value]) => (
				<div key={label} className="contents">
					<dt className="muted">{label}</dt>
					<dd className="wrap-anywhere">
						<Breakable text={value} />
					</dd>
				</div>
			))}
		</dl>
	);
}
