"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { PageHead } from "@/components/portal/page-head";
import { Detail, Split } from "@/components/portal/split";
import { Tag } from "@/components/portal/tag";
import {
	CATALOG_TIERS,
	CLEAR_FILTERS,
	catalogHref,
	hasActiveFilters,
	readCatalogFilters,
} from "@/lib/catalog-url";
import { inventoryQuery } from "@/lib/queries";
import { useShowExamples } from "@/lib/show-examples";
import { parseSort, type SortColumns, sortRows } from "@/lib/sort";
import type { CatalogInventory, CatalogSummary } from "@/lib/types";
import { LoadError } from "../ui/load-error";
import { Skeleton } from "../ui/skeleton";
import { Chip, type Choice, MoreFilters } from "./catalog-filters";
import { CatalogRows } from "./catalog-list";
import { kindLabel } from "./facts";
import { InventoryNotice } from "./inventory-notice";
import { TableDetail } from "./table-detail";

const SOURCES: Record<CatalogInventory["source"], string> = {
	metadata_service: "Durin (metadata service)",
	morax_preview: "Morax definitions (preview)",
	morax_clickhouse_preview: "Morax and ClickHouse (preview)",
};

const SORT_COLUMNS: SortColumns<CatalogSummary> = {
	id: (row) => row.id,
	tier: (row) => row.tier,
	owner: (row) => row.owner,
	columns: (row) => row.column_count,
	rows: (row) => row.rows,
};
const SORT_LABELS: Record<string, string> = {
	id: "Name",
	"-id": "Name, Z to A",
	owner: "Owner",
	"-owner": "Owner, Z to A",
	tier: "Tier",
	"-tier": "Tier, Z to A",
	"-columns": "Most columns",
	columns: "Fewest columns",
	"-rows": "Most rows",
	rows: "Fewest rows",
};

function uniqueSorted(values: string[], current: string | undefined): string[] {
	const found = new Set(values.filter(Boolean));
	if (current) found.add(current);
	return [...found].sort();
}

function address(): URLSearchParams {
	return new URLSearchParams(window.location.search);
}

export function CatalogView() {
	const router = useRouter();
	const params = useSearchParams();
	const named = params.get("table");

	// The URL is the only source of filter state, so a link or reload restores the same view.
	const [showExamples, setShowExamples] = useShowExamples();
	const filters = readCatalogFilters(params, showExamples);
	// Read from and written to the address itself: `params` lags behind it, and a second quick
	// change built on it would undo the first.
	const update = useCallback(
		(changes: Record<string, string | undefined>) =>
			window.history.replaceState(null, "", catalogHref(address(), changes)),
		[],
	);

	// Typing stays local and reaches the URL after a pause; back/forward updates the box.
	const [text, setText] = useState(filters.q ?? "");
	const written = useRef(filters.q ?? "");
	const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	const search = (value: string) => {
		setText(value);
		clearTimeout(timer.current);
		timer.current = setTimeout(() => {
			written.current = value.trim();
			update({ q: value.trim() || undefined });
		}, 250);
	};
	const urlQ = filters.q ?? "";
	useEffect(() => {
		if (urlQ !== written.current) {
			written.current = urlQ;
			clearTimeout(timer.current);
			setText(urlQ);
		}
	}, [urlQ]);
	useEffect(() => () => clearTimeout(timer.current), []);

	const list = useQuery({
		...inventoryQuery(filters),
		// The old rows stay, marked as updating, while a changed filter loads.
		placeholderData: keepPreviousData,
	});
	const inventory = list.isError ? undefined : list.data;
	const updating = list.isPlaceholderData;
	const partial = inventory?.coverage === "partial";
	const sort = parseSort(params.get("sort") ?? "", SORT_COLUMNS);
	// The API has no database filter, so this one is applied to its answer.
	const database = params.get("database")?.trim() || undefined;
	const items = sortRows(
		(inventory?.items ?? []).filter((item) => !database || item.database === database),
		sort,
		SORT_COLUMNS,
	);

	// Without a table in the address the first one listed is shown. It stays while the filters
	// change, so the record does not jump under the reader.
	const [first, setFirst] = useState<string>();
	if (!first && items.length) setFirst(items[0].id);
	const selected = named ?? first ?? items[0]?.id;

	// Options come from the unfiltered inventory (same cache entry as the default view).
	const facets = useQuery(inventoryQuery({ includeExample: filters.includeExample }));
	const facetInventory = facets.isError ? undefined : facets.data;
	const facetItems = facetInventory?.items ?? [];
	// Only a complete inventory can say how many there are.
	const total = (test: (item: CatalogSummary) => boolean | null) =>
		facetInventory?.coverage === "complete" ? facetItems.filter(test).length : undefined;
	const tables = total(() => true);
	const undeclared = total((item) => item.declared === false);

	// The table the user just chose; its detail takes focus once it has loaded.
	const [chosen, setChosen] = useState<string | null>(null);
	const typed = useRef(text);
	typed.current = text;
	const open = useCallback(
		(id: string) => {
			const now = address();
			setChosen(id);
			// A search still waiting for its pause belongs to the entry being left: write it there
			// now, or its late update would cancel this navigation and Back would forget it.
			clearTimeout(timer.current);
			const q = typed.current.trim() || undefined;
			written.current = q ?? "";
			if ((q ?? "") !== (now.get("q") ?? "")) update({ q });
			if (now.get("table") === id) return;
			router.push(catalogHref(now, { q, table: id, tab: undefined }), { scroll: false });
		},
		[router, update],
	);
	// After Back or Forward the name that had the focus is gone; the row of the table now shown
	// gets it. Not at first, and not for a table just chosen, whose detail takes it.
	const shown = useRef(selected);
	useEffect(() => {
		const before = shown.current;
		shown.current = selected;
		if (!before || !selected || before === selected || chosen === selected) return;
		if (document.activeElement !== document.body) return;
		const rows = document.querySelectorAll<HTMLElement>("[data-dataset]");
		[...rows].find((row) => row.dataset.dataset === selected)?.focus({ preventScroll: true });
	}, [selected, chosen]);
	// The table is named with its tab, so a reload shows the same tab of the same table.
	const setTab = (tab: string) =>
		update({ table: selected, tab: tab === "overview" ? undefined : tab });
	const clearFilters = () => {
		// A search still waiting for its pause would come back after the clear.
		clearTimeout(timer.current);
		written.current = "";
		setText("");
		update(CLEAR_FILTERS);
	};

	const choices: Choice[] = [
		{
			label: "Namespace",
			all: "All namespaces",
			value: filters.namespace ?? "",
			options: uniqueSorted(
				facetItems.map((item) => item.namespace),
				filters.namespace,
			).map((value) => ({ value, label: value })),
			// A database belongs to one namespace, so an older choice could match nothing.
			onChange: (value) => update({ namespace: value, database: undefined }),
		},
		{
			label: "Database",
			all: "All databases",
			value: database ?? "",
			options: uniqueSorted(
				facetItems
					.filter((item) => !filters.namespace || item.namespace === filters.namespace)
					.map((item) => item.database),
				database,
			).map((value) => ({ value, label: value })),
			onChange: (value) => update({ database: value }),
		},
		{
			label: "Kind",
			all: "All kinds",
			value: filters.kind ?? "",
			options: uniqueSorted(
				facetItems.map((item) => item.kind),
				filters.kind,
			).map((value) => ({ value, label: kindLabel(value) })),
			onChange: (value) => update({ kind: value }),
		},
		{
			label: "Sort by",
			all: "Catalog order",
			value: sort ? `${sort.descending ? "-" : ""}${sort.key}` : "",
			options: Object.entries(SORT_LABELS).map(([value, label]) => ({ value, label })),
			onChange: (value) => update({ sort: value }),
		},
	];

	const status = updating
		? "Updating…"
		: !inventory
			? ""
			: partial
				? `${items.length} available`
				: tables === undefined
					? `${items.length} found`
					: `${items.length} of ${tables}`;

	return (
		<>
			<PageHead
				title="Data catalog"
				count={
					tables === undefined
						? undefined
						: {
								n: tables,
								label: `${tables === 1 ? "table" : "tables"} indexed${list.isFetching && !updating && !list.isPending ? " · refreshing" : ""}`,
							}
				}
				aside={
					inventory ? (
						<div className="chips">
							<Tag tone={partial ? "warn" : "info"}>
								Source: {SOURCES[inventory.source]} ·{" "}
								{partial ? "incomplete" : "complete for this source snapshot"}
							</Tag>
							{undeclared ? (
								<Tag tone="warn">{undeclared} not declared in Morax</Tag>
							) : null}
						</div>
					) : null
				}
			>
				Every ClickHouse table the platform knows, with its columns, PII, owner, ontology
				entity, contract and lineage. Read on your behalf. Tables of other namespaces are
				listed too. Column values are never shown here, so PII stays hidden.
			</PageHead>
			<Split
				list={
					<section className="panel lb" aria-label="Tables">
						<header>
							<h3>Tables</h3>
							<output className="muted">{status}</output>
						</header>
						<div className="pb grid gap-2.5 border-b border-line">
							<input
								id="cq"
								type="search"
								className="field border bg-surface"
								aria-label="Search the catalog"
								placeholder="Search table name, column or description"
								value={text}
								onChange={(event) => search(event.target.value)}
							/>
							<MoreFilters
								choices={choices}
								examples={filters.includeExample === true}
								onExamples={(checked) => {
									setShowExamples(checked);
									update({ examples: checked ? "true" : undefined });
								}}
								note={
									facets.isError
										? "Namespace, database and kind options are unavailable. Current filters still apply."
										: facets.data?.coverage === "partial"
											? "Namespace, database and kind options list the available results only."
											: undefined
								}
								chips={
									<>
										<Chip
											pressed={filters.tier === undefined}
											count={tables}
											onClick={() => update({ tier: undefined })}
										>
											All tiers
										</Chip>
										{CATALOG_TIERS.map((name) => (
											<Chip
												key={name}
												pressed={filters.tier === name}
												count={total((item) => item.tier === name)}
												onClick={() => update({ tier: name })}
											>
												{name}
											</Chip>
										))}
										<Chip
											pressed={Boolean(filters.pii)}
											count={total((item) => item.has_pii)}
											onClick={() =>
												update({ pii: filters.pii ? undefined : "true" })
											}
										>
											Has PII
										</Chip>
										<Chip
											pressed={Boolean(filters.federated)}
											count={total((item) => item.federated)}
											onClick={() =>
												update({
													federated: filters.federated
														? undefined
														: "true",
												})
											}
										>
											federated_
										</Chip>
									</>
								}
							/>
							{hasActiveFilters(filters) || database ? (
								<button
									type="button"
									className="link justify-self-start"
									onClick={clearFilters}
								>
									Clear filters
								</button>
							) : null}
						</div>
						{list.isPending ? (
							<output className="pb block space-y-3">
								<span className="sr-only">Loading catalog…</span>
								{["r1", "r2", "r3", "r4", "r5"].map((id) => (
									<Skeleton key={id} className="h-10 w-full" />
								))}
							</output>
						) : null}
						{list.isError ? (
							<div className="pb">
								<LoadError
									inPanel
									title="Catalog unavailable"
									subject="the catalog"
									error={list.error}
									message={
										list.data && !updating
											? "Previous results were hidden after the refresh failed."
											: "The list of tables could not be read."
									}
									onRetry={() => void list.refetch()}
								/>
							</div>
						) : null}
						{inventory && partial ? (
							<InventoryNotice
								inventory={inventory}
								refreshing={list.isFetching}
								className="block border-b border-line bg-warn-soft px-4 py-2 text-[13px] text-warn"
							/>
						) : null}
						{inventory ? (
							<CatalogRows
								items={items}
								empty={
									partial
										? "No matches in the available results. Other tables may be missing."
										: "No matching tables."
								}
								open={selected}
								reveal={named}
								updating={updating}
								sort={sort}
								onSort={(value) => update({ sort: value || undefined })}
								onOpen={open}
							/>
						) : null}
					</section>
				}
				detail={
					selected ? (
						<TableDetail
							key={selected}
							id={selected}
							onOpen={open}
							tab={params.get("tab")}
							onTab={setTab}
							focusOnLoad={chosen === selected}
						/>
					) : (
						<Detail icon="cols" title="No table open">
							<p className="muted">
								{list.isPending
									? "Loading the catalog…"
									: list.isError
										? "The catalog could not be read, so there is no table to show."
										: "There is no table to show for these filters."}
							</p>
						</Detail>
					)
				}
			/>
		</>
	);
}
