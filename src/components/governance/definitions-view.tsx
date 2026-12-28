"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { ListHandle } from "@/components/portal/list-width";
import { PageHead } from "@/components/portal/page-head";
import { Split } from "@/components/portal/split";
import { Tag } from "@/components/portal/tag";
import { LoadError } from "@/components/ui/load-error";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { useNamespace } from "@/lib/namespace";
import { definitionsQuery } from "@/lib/queries";
import { useShowExamples } from "@/lib/show-examples";
import { parseSort, type SortColumns, sortRows } from "@/lib/sort";
import type { DefinitionSummary } from "@/lib/spec-types";
import { useUrlFilters, useUrlSearch } from "@/lib/use-url-filters";
import { DefinitionRecord } from "./definition-detail-view";
import { NewTableForm } from "./new-table-form";
import {
	Choose,
	Find,
	RecordLink,
	RecordList,
	RecordRow,
	RowNote,
	useKeptSearch,
	useRecordId,
} from "./record-list";

const SORT_COLUMNS: SortColumns<DefinitionSummary> = {
	id: (row) => row.id,
	kind: (row) => row.kind,
	namespace: (row) => row.namespace,
	engine: (row) => row.engine,
	columns: (row) => (row.kind === "database" ? null : row.column_count),
};
const SORTS = [
	{ value: "id", label: "Name, A to Z" },
	{ value: "-id", label: "Name, Z to A" },
	{ value: "kind", label: "Kind" },
	{ value: "namespace", label: "Namespace" },
	{ value: "engine", label: "Engine" },
	{ value: "-columns", label: "Columns, most first" },
	{ value: "columns", label: "Columns, fewest first" },
];
/** Any of these in the address asks for the declared definitions, also in an older link. */
const LIST_PARAMS = ["view", "q", "kind", "namespace", "database", "examples", "sort"];

const isDatabase = (row: DefinitionSummary) => row.kind === "database";
const databaseOf = (row: DefinitionSummary) =>
	isDatabase(row) ? row.id : row.id.slice(0, Math.max(0, row.id.indexOf(".")));

export function DefinitionsHeader({ declared = false }: { declared?: boolean }) {
	return (
		<PageHead
			title="Table definitions"
			aside={
				declared ? (
					<Link href="/tables" className="btn pri">
						+ New table
					</Link>
				) : undefined
			}
		>
			ClickHouse tables and databases are created from the resource spec in{" "}
			<span className="mono">resources/&lt;ns&gt;/&lt;database&gt;/&lt;table&gt;/</span>{" "}
			(layout D-M1, same as <span className="mono">jobs/&lt;ns&gt;/&lt;database&gt;/</span>,
			no folder per store), not from manual SQL. Every change is an MR to morax, and the data
			modeling rules are checked before the MR opens. Access to buckets, Metabase and users is
			requested in the Request access menu.
		</PageHead>
	);
}

/** Reads the open record from the address, so the list stays as it is while records change. */
export function DefinitionsArea() {
	return <DefinitionsView selected={useRecordId("/tables")} />;
}

/** The form for a new table, or the declared definitions once one of them is asked for. */
export function DefinitionsView({ selected }: { selected?: string }) {
	const { get } = useUrlFilters();
	const { current } = useNamespace();
	if (selected || LIST_PARAMS.some(get))
		return (
			<>
				<DefinitionsHeader declared />
				<DeclaredDefinitions selected={selected} />
			</>
		);
	return (
		<>
			<DefinitionsHeader />
			<div className="split">
				<ExistingDatabases />
				<ListHandle />
				<NewTableForm key={current} namespace={current} />
			</div>
		</>
	);
}

interface Database {
	name: string;
	engine: string | null;
	contents: string;
}

function databases(rows: DefinitionSummary[]): Database[] {
	const names = [...new Set(rows.map(databaseOf))].filter(Boolean);
	return names.map((name) => {
		const inside = rows.filter((row) => !isDatabase(row) && databaseOf(row) === name);
		const views = inside.filter((row) => row.kind === "view").length;
		const tables = inside.length - views;
		return {
			name,
			engine: rows.find((row) => isDatabase(row) && row.id === name)?.engine ?? null,
			contents:
				[
					tables ? `${tables} ${tables === 1 ? "table" : "tables"}` : "",
					views ? `${views} ${views === 1 ? "view" : "views"}` : "",
				]
					.filter(Boolean)
					.join(", ") || "no tables declared",
		};
	});
}

/** The databases of the declared definitions; each leads to what is declared in it. */
function ExistingDatabases() {
	const { current } = useNamespace();
	const { data, isPending, isError, error, refetch } = useQuery(definitionsQuery(false));
	const rows = databases((data ?? []).filter((row) => !current || row.namespace === current));
	return (
		<section className="panel">
			<header>
				<h3 aria-level={2}>Existing databases</h3>
				<Link href="/tables?view=declared" className="btn sm">
					View definitions
				</Link>
			</header>
			<div className="tw">
				<table aria-label="Existing databases">
					<thead>
						<tr>
							<th scope="col">Database</th>
							<th scope="col">Engine</th>
							<th scope="col">Contents</th>
						</tr>
					</thead>
					<tbody>
						{isPending ? (
							<RowNote span={3}>
								<LoadingSkeleton label="Loading Morax definitions..." />
							</RowNote>
						) : isError ? (
							<RowNote span={3}>
								<LoadError
									title="Unable to load table definitions"
									subject="Morax metadata"
									error={error}
									inPanel
									onRetry={() => void refetch()}
								/>
							</RowNote>
						) : rows.length === 0 ? (
							<RowNote span={3}>No databases declared in this namespace.</RowNote>
						) : (
							rows.map((row) => (
								<RecordRow key={row.name} selected={false}>
									<td className="mono">
										<RecordLink
											id={row.name}
											href={`/tables?database=${encodeURIComponent(row.name)}`}
										/>
									</td>
									<td>
										{row.engine ? (
											<Tag
												tone={
													row.engine.startsWith("Replicated")
														? "ok"
														: "warn"
												}
											>
												{row.engine}
											</Tag>
										) : (
											<Tag>Not declared</Tag>
										)}
									</td>
									<td>{row.contents}</td>
								</RecordRow>
							))
						)}
					</tbody>
				</table>
			</div>
		</section>
	);
}

const unique = (values: string[]) => [...new Set(values)].filter(Boolean).sort();

function DeclaredDefinitions({ selected }: { selected?: string }) {
	const { get, set: setUrl } = useUrlFilters();
	const [search, setSearch] = useUrlSearch();
	const kept = useKeptSearch("view");
	// Without a record, `view` keeps the list open when the last filter is taken away.
	const set = (changes: Record<string, string>) =>
		setUrl({ ...changes, view: selected ? "" : "declared" });
	const { current } = useNamespace();
	const [storedExample, setStoredExample] = useShowExamples();
	// A link that states it wins; otherwise the reader's own choice applies.
	const includeExample = get("examples") === "true" || storedExample;
	const { data, isPending, isError, error, refetch } = useQuery(definitionsQuery(includeExample));

	const namespace = get("namespace");
	const kind = get("kind");
	const database = get("database");
	const sort = parseSort(get("sort"), SORT_COLUMNS);
	const query = search.trim().toLowerCase();
	const filtered = Boolean(namespace || kind || database || query || sort);
	const inPlace = namespace || current;
	const mine = (data ?? []).filter(
		(row) => !inPlace || row.namespace === inPlace || row.id === selected,
	);
	const rows = sortRows(
		mine.filter(
			(row) =>
				(!kind || row.kind === kind) &&
				(!database || databaseOf(row) === database) &&
				[row.id, row.owner, row.engine ?? "", row.source_path].some((value) =>
					value.toLowerCase().includes(query),
				),
		),
		sort,
		SORT_COLUMNS,
	);
	const open = selected ?? (isPending || isError ? undefined : rows[0]?.id);

	const failed = (
		<LoadError
			title="Unable to load table definitions"
			subject="Morax metadata"
			error={error}
			inPanel
			onRetry={() => void refetch()}
		/>
	);
	if (isError && !open)
		return (
			<section className="panel">
				<div className="pb">{failed}</div>
			</section>
		);

	return (
		<Split
			list={
				<RecordList
					title="Declared definitions"
					label="Table definitions"
					selected={open}
					filtered={filtered}
					onClear={() => {
						setSearch("");
						set({ namespace: "", kind: "", database: "", sort: "" });
					}}
					count={
						data
							? filtered
								? `${rows.length} of ${mine.length}`
								: mine.length
							: undefined
					}
					filters={
						<>
							<Find
								label="Search definitions"
								placeholder="Search definitions, owners or engines…"
								value={search}
								onChange={(value) => {
									setSearch(value);
									set({});
								}}
							/>
							<Choose
								label="Filter database"
								none="All databases"
								value={database}
								options={unique([...mine.map(databaseOf), database])}
								onChange={(value) => set({ database: value })}
							/>
							<Choose
								label="Filter kind"
								none="All kinds"
								value={kind}
								options={unique([...mine.map((row) => row.kind), kind])}
								onChange={(value) => set({ kind: value })}
							/>
							<Choose
								label="Filter namespace"
								none={current ? "This namespace" : "All namespaces"}
								value={namespace}
								options={unique([
									...(data ?? []).map((row) => row.namespace),
									namespace,
								])}
								onChange={(value) => set({ namespace: value, database: "" })}
							/>
							<Choose
								label="Sort definitions"
								none="Declared order"
								value={get("sort")}
								options={SORTS}
								onChange={(value) => set({ sort: value })}
							/>
							<label className="full flex items-center gap-2">
								<input
									type="checkbox"
									className="size-4 accent-accent"
									checked={includeExample}
									onChange={(event) => {
										setStoredExample(event.target.checked);
										set({ examples: event.target.checked ? "true" : "" });
									}}
								/>
								Include examples
							</label>
						</>
					}
				>
					<thead>
						<tr>
							<th scope="col">Definition</th>
							<th scope="col">Kind</th>
						</tr>
					</thead>
					<tbody>
						{isPending ? (
							<RowNote span={2}>
								<LoadingSkeleton label="Loading Morax definitions..." />
							</RowNote>
						) : isError ? (
							<RowNote span={2}>{failed}</RowNote>
						) : rows.length === 0 ? (
							<RowNote span={2}>
								{filtered
									? "No definitions found. Try changing your search or filters."
									: "No definitions in this namespace."}
							</RowNote>
						) : (
							rows.map((row) => (
								<RecordRow key={row.id} selected={row.id === open}>
									<td className="mono">
										<RecordLink
											id={row.id}
											href={`/tables/${encodeURIComponent(row.id)}${kept}`}
											selected={row.id === open}
										/>
									</td>
									<td>
										<div className="chips">
											<Tag tone="acc">{row.kind}</Tag>
											{row.example ? <Tag>example</Tag> : null}
										</div>
									</td>
								</RecordRow>
							))
						)}
					</tbody>
				</RecordList>
			}
			detail={open ? <DefinitionRecord key={open} tableId={open} /> : null}
		/>
	);
}
