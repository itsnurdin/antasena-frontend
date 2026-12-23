"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo } from "react";
import { Tag } from "@/components/catalog/badges";
import { DataTable, SortableTh } from "@/components/ui/data-table";
import { ExamplesToggle, SearchBox } from "@/components/ui/filters";
import { LoadError } from "@/components/ui/load-error";
import { RecordName } from "@/components/ui/record-name";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { specsApi } from "@/lib/api";
import { useShowExamples } from "@/lib/show-examples";
import { parseSort, type SortColumns, sortRows } from "@/lib/sort";
import type { PrivacyEntry } from "@/lib/spec-types";
import { useUrlFilters, useUrlSearch } from "@/lib/use-url-filters";
import { Empty, PageHeader } from "./shared";

const UNDECLARED = "not declared";
const SORT_COLUMNS: SortColumns<PrivacyEntry> = {
	id: (entry) => entry.id,
	classification: (entry) => entry.classification ?? UNDECLARED,
	role: (entry) => entry.reader_role,
};

export function PrivacyHeader() {
	return (
		<PageHeader title="Data privacy">
			The PII posture each Morax resource declares: classification, rationale, PII columns and
			the reader role access should be narrowed to.
		</PageHeader>
	);
}

export function PrivacyView() {
	const { get, set } = useUrlFilters();
	const [search, setSearch] = useUrlSearch();
	const query = search.trim().toLowerCase();
	const classification = get("classification");
	const setClassification = (value: string) => set({ classification: value });
	const [storedExample, setStoredExample] = useShowExamples();
	// A link that states it wins; otherwise the reader's own choice applies.
	const includeExample = get("examples") === "true" || storedExample;
	const { data, isPending, isError, error, refetch } = useQuery({
		queryKey: ["privacy"],
		queryFn: () => specsApi.privacy(),
	});

	const visible = useMemo(
		() => (data?.entries ?? []).filter((entry) => includeExample || !entry.example),
		[data, includeExample],
	);
	const counts = useMemo(() => {
		const found = new Map<string, number>();
		for (const entry of visible) {
			const key = entry.classification ?? UNDECLARED;
			found.set(key, (found.get(key) ?? 0) + 1);
		}
		return [...found.entries()].sort(([a], [b]) => a.localeCompare(b));
	}, [visible]);
	const sort = parseSort(get("sort"), SORT_COLUMNS);
	const setSort = (value: string) => set({ sort: value });
	const matches = visible.filter(
		(entry) =>
			(!classification || (entry.classification ?? UNDECLARED) === classification) &&
			[entry.id, entry.namespace, entry.reader_role, ...entry.pii_columns].some((value) =>
				value?.toLowerCase().includes(query),
			),
	);
	const rows = sortRows(matches, sort, SORT_COLUMNS);

	return (
		<div className="flex flex-col gap-4">
			<PrivacyHeader />
			{isPending ? (
				<LoadingSkeleton label="Loading PII declarations..." />
			) : isError ? (
				<LoadError
					title="Unable to load PII declarations"
					subject="Morax metadata"
					error={error}
					onRetry={() => void refetch()}
				/>
			) : (
				<>
					<div role="note" className="notice">
						{data.note}
					</div>
					<div className="flex flex-wrap items-center gap-3">
						<SearchBox
							label="Search resources"
							placeholder="Search resources, PII columns or reader roles…"
							value={search}
							onChange={setSearch}
						/>
						<ExamplesToggle
							checked={includeExample}
							onChange={(checked) => {
								setStoredExample(checked);
								set({ examples: checked ? "true" : "" });
								setClassification("");
							}}
						/>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						<button
							type="button"
							aria-pressed={classification === ""}
							onClick={() => setClassification("")}
							className="chip"
						>
							All ({visible.length})
						</button>
						{counts.map(([key, count]) => (
							<button
								key={key}
								type="button"
								aria-pressed={classification === key}
								onClick={() => setClassification(key)}
								className="chip"
							>
								{key} ({count})
							</button>
						))}
					</div>
					{rows.length === 0 ? (
						<Empty title="No resources">
							No resource matches this search and classification.
						</Empty>
					) : (
						<DataTable label="PII declarations">
							<thead>
								<tr>
									<SortableTh column="id" sort={sort} onSort={setSort}>
										Resource
									</SortableTh>
									<SortableTh
										column="classification"
										sort={sort}
										onSort={setSort}
									>
										Classification
									</SortableTh>
									<th scope="col">PII columns</th>
									<SortableTh column="role" sort={sort} onSort={setSort}>
										Reader role
									</SortableTh>
									<th scope="col">Retention</th>
								</tr>
							</thead>
							<tbody>
								{rows.map((entry) => (
									<tr key={entry.id}>
										<td className="min-w-64">
											<Link
												href={`/tables/${encodeURIComponent(entry.id)}`}
												aria-label={entry.id}
												className="record break-words"
											>
												<RecordName id={entry.id} />
											</Link>
											<div className="mt-1 text-xs text-muted">
												{entry.namespace} / {entry.kind}
												{entry.labeled_columns.length
													? ` / ${entry.labeled_columns.length} labeled columns`
													: ""}
											</div>
											{entry.rationale ? (
												<details className="mt-1 max-w-md text-xs text-muted">
													<summary className="cursor-pointer">
														Rationale
													</summary>
													<p className="mt-1">{entry.rationale}</p>
												</details>
											) : null}
										</td>
										<td>
											<Tag
												tone={
													!entry.classification ||
													entry.classification === "none"
														? "neutral"
														: "warn"
												}
											>
												{entry.classification ?? UNDECLARED}
											</Tag>
										</td>
										<td className="wrap-anywhere">
											{entry.pii_columns.join(", ") || "—"}
										</td>
										<td className="wrap-anywhere">
											{entry.reader_role ?? "—"}
										</td>
										<td className="min-w-56 font-mono text-xs text-muted wrap-anywhere">
											{entry.ttl_rule ?? "—"}
										</td>
									</tr>
								))}
							</tbody>
						</DataTable>
					)}
				</>
			)}
		</div>
	);
}
