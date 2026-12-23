"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useMemo } from "react";
import { Tag } from "@/components/catalog/badges";
import { Breakable } from "@/components/ui/breakable";
import { DataTable, SortableTh } from "@/components/ui/data-table";
import { ExamplesToggle, FilterSelect, SearchBox } from "@/components/ui/filters";
import { LoadError } from "@/components/ui/load-error";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { definitionsQuery } from "@/lib/queries";
import { useShowExamples } from "@/lib/show-examples";
import { parseSort, type SortColumns, sortRows } from "@/lib/sort";
import type { DefinitionSummary } from "@/lib/spec-types";
import { useUrlFilters, useUrlSearch } from "@/lib/use-url-filters";
import { Empty, PageHeader } from "./shared";

const SORT_COLUMNS: SortColumns<DefinitionSummary> = {
	id: (row) => row.id,
	kind: (row) => row.kind,
	namespace: (row) => row.namespace,
	engine: (row) => row.engine,
	columns: (row) => (row.kind === "database" ? null : row.column_count),
};

export function DefinitionsHeader() {
	return (
		<PageHeader title="Table definitions" eyebrow="BATCH">
			Resource specifications declared in Morax (tables, views, databases), read-only. A
			change to a definition is a merge request to Morax, not an edit here.
		</PageHeader>
	);
}

export function DefinitionsView() {
	const { get, set } = useUrlFilters();
	const [search, setSearch] = useUrlSearch();
	const namespace = get("namespace");
	const kind = get("kind");
	const [storedExample, setStoredExample] = useShowExamples();
	// A link that states it wins; otherwise the reader's own choice applies.
	const includeExample = get("examples") === "true" || storedExample;

	const { data, isPending, isError, error, refetch } = useQuery(definitionsQuery(includeExample));
	const sort = parseSort(get("sort"), SORT_COLUMNS);
	const setSort = (value: string) => set({ sort: value });

	const namespaces = useMemo(
		() =>
			[...new Set([...(data ?? []).map((row) => row.namespace), namespace])]
				.filter(Boolean)
				.sort(),
		[data, namespace],
	);
	const kinds = useMemo(
		() => [...new Set([...(data ?? []).map((row) => row.kind), kind])].filter(Boolean).sort(),
		[data, kind],
	);

	const filtered = useMemo(() => {
		const query = search.trim().toLowerCase();
		return (data ?? []).filter((row) => {
			if (namespace && row.namespace !== namespace) return false;
			if (kind && row.kind !== kind) return false;
			if (!query) return true;
			return [row.id, row.owner, row.engine ?? "", row.source_path].some((value) =>
				value.toLowerCase().includes(query),
			);
		});
	}, [data, namespace, kind, search]);
	const rows = sortRows(filtered, sort, SORT_COLUMNS);

	return (
		<div className="flex flex-col gap-5">
			<DefinitionsHeader />

			<div className="flex flex-wrap items-center gap-3">
				<SearchBox
					label="Search definitions"
					placeholder="Search definitions, owners or engines…"
					value={search}
					onChange={setSearch}
				/>
				<FilterSelect
					label="Filter namespace"
					all="All namespaces"
					value={namespace}
					options={namespaces}
					onChange={(value) => set({ namespace: value })}
				/>
				<FilterSelect
					label="Filter kind"
					all="All kinds"
					value={kind}
					options={kinds}
					onChange={(value) => set({ kind: value })}
				/>
				<ExamplesToggle
					checked={includeExample}
					onChange={(checked) => {
						setStoredExample(checked);
						set({ examples: checked ? "true" : "", namespace: "", kind: "" });
					}}
				/>
			</div>

			{isPending ? (
				<LoadingSkeleton label="Loading Morax definitions..." />
			) : isError ? (
				<LoadError
					title="Unable to load table definitions"
					subject="Morax metadata"
					error={error}
					onRetry={() => void refetch()}
				/>
			) : filtered.length === 0 ? (
				<Empty title="No definitions found">Try changing your search or filters.</Empty>
			) : (
				<DataTable label="Table definitions">
					<thead>
						<tr>
							<SortableTh column="id" sort={sort} onSort={setSort}>
								Definition
							</SortableTh>
							<SortableTh column="kind" sort={sort} onSort={setSort}>
								Kind
							</SortableTh>
							<SortableTh column="namespace" sort={sort} onSort={setSort}>
								Namespace
							</SortableTh>
							<SortableTh column="engine" sort={sort} onSort={setSort}>
								Engine
							</SortableTh>
							<SortableTh column="columns" sort={sort} onSort={setSort} align="right">
								Columns
							</SortableTh>
							<th scope="col">Declared</th>
						</tr>
					</thead>
					<tbody>
						{rows.map((row) => (
							<tr key={row.id}>
								<td>
									<Link
										href={`/tables/${encodeURIComponent(row.id)}`}
										aria-label={row.id}
										className="font-mono text-[13px] font-medium text-accent break-words hover:underline"
									>
										<Breakable text={row.id} />
									</Link>
									<div className="mt-1 text-xs text-muted">
										{row.owner || "No owner declared"}
									</div>
								</td>
								<td>{row.kind}</td>
								<td>{row.namespace}</td>
								<td className="font-mono text-muted">{row.engine || "—"}</td>
								<td className="text-right tabular-nums text-muted">
									{row.kind === "database" ? "—" : row.column_count}
								</td>
								<td>
									<div className="flex flex-wrap gap-1">
										{row.pii_classification ? (
											<Tag
												tone={
													row.pii_classification === "none"
														? "neutral"
														: "warn"
												}
											>
												pii: {row.pii_classification}
											</Tag>
										) : null}
										{row.has_contract ? <Tag tone="info">contract</Tag> : null}
										{row.example ? <Tag>example</Tag> : null}
									</div>
								</td>
							</tr>
						))}
					</tbody>
				</DataTable>
			)}

			{!isPending && !isError && (
				<p className="text-xs text-muted">
					Showing {filtered.length} of {data?.length ?? 0} Morax definitions
				</p>
			)}
		</div>
	);
}
