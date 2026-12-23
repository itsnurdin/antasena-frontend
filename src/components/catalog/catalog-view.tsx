"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ArrowLeft, Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import {
	type ReactNode,
	type RefObject,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";
import { Breakable } from "@/components/ui/breakable";
import { Skeleton } from "@/components/ui/skeleton";
import { accessDeniedMessage, isRetryable } from "@/lib/access-error";
import {
	CATALOG_TIERS,
	CLEAR_FILTERS,
	catalogHref,
	hasActiveFilters,
	readCatalogFilters,
} from "@/lib/catalog-url";
import { formatCount } from "@/lib/format";
import { useListPlace } from "@/lib/list-place";
import { inventoryQuery } from "@/lib/queries";
import { useShowExamples } from "@/lib/show-examples";
import { parseSort, type SortColumns, sortRows } from "@/lib/sort";
import type { CatalogSummary as CatalogRow } from "@/lib/types";
import { SortableTh } from "../ui/data-table";
import { PageTitle } from "../ui/page-title";
import { Tag, TierDot, TierTag, UndeclaredTag } from "./badges";
import { CatalogSummary } from "./catalog-summary";
import { InventoryNotice } from "./inventory-notice";
import { TableDetail } from "./table-detail";

/** A 32px filter button. `shape` sets its corners: alone, or a part of the tier control. */
function Chip({
	pressed,
	onClick,
	shape = "rounded-md",
	children,
}: {
	pressed: boolean;
	onClick: () => void;
	shape?: string;
	children: React.ReactNode;
}) {
	return (
		<button
			type="button"
			aria-pressed={pressed}
			onClick={onClick}
			className={`inline-flex h-8 items-center gap-1.5 border px-2 font-mono text-xs focus-visible:relative focus-visible:z-10 max-[1100px]:h-11 ${shape} ${
				pressed
					? "relative border-accent bg-accent-soft font-bold text-accent"
					: "border-line bg-surface hover:bg-surface2"
			}`}
		>
			{children}
		</button>
	);
}

function uniqueSorted(values: string[], current: string | undefined): string[] {
	const found = new Set(values.filter(Boolean));
	if (current) found.add(current);
	return [...found].sort();
}

function kindLabel(kind: string): string {
	return kind.replaceAll("_", " ");
}

const SORT_COLUMNS: SortColumns<CatalogRow> = {
	id: (row) => row.id,
	owner: (row) => row.owner,
	columns: (row) => row.column_count,
	rows: (row) => row.rows,
};

function address(): URLSearchParams {
	return new URLSearchParams(window.location.search);
}

/** Its own component, so the place is restored once the rows are there. */
function ListBox({
	box,
	updating,
	children,
}: {
	box: RefObject<HTMLDivElement | null>;
	updating: boolean;
	children: ReactNode;
}) {
	useListPlace(box, "Catalog tables");
	return (
		<div
			ref={box}
			aria-busy={updating}
			className={`overflow-x-auto split:min-h-0 split:flex-1 split:overflow-y-auto split:[&_thead_th]:sticky split:[&_thead_th]:top-0 ${updating ? "opacity-60" : ""}`}
		>
			{children}
		</div>
	);
}

export function CatalogView() {
	const router = useRouter();
	const params = useSearchParams();
	const selected = params.get("table");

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
	const sort = parseSort(params.get("sort") ?? "", SORT_COLUMNS);
	const items = sortRows(inventory?.items ?? [], sort, SORT_COLUMNS);
	const setSort = (value: string) => update({ sort: value || undefined });
	// With nothing open the list has the whole page, and room for more columns.
	const wide = !selected;
	const hasRowCounts = items.some((item) => item.rows !== null && item.rows !== undefined);
	const columnCount = 2 + (wide ? 2 : 0) + (hasRowCounts ? 1 : 0);

	// Options come from the unfiltered inventory (same cache entry as the default view).
	const facetFilters = { includeExample: filters.includeExample };
	const facets = useQuery(inventoryQuery(facetFilters));
	const facetItems = facets.isError ? [] : (facets.data?.items ?? []);
	const namespaces = uniqueSorted(
		facetItems.map((item) => item.namespace),
		filters.namespace,
	);
	const kinds = uniqueSorted(
		facetItems.map((item) => item.kind),
		filters.kind,
	);

	// The dataset the user just chose; its detail takes focus once it has loaded.
	const [chosen, setChosen] = useState<string | null>(null);
	// A selection is a history entry, so Back returns to the list.
	const listScroll = useRef<number | null>(null);
	// The dataset whose entry sits directly on top of the list's, so "Back to results" can pop it.
	const openedFromList = useRef<string | null>(null);
	const typed = useRef(text);
	typed.current = text;
	const open = useCallback(
		(id: string) => {
			const now = address();
			const fromList = !now.get("table");
			if (fromList) listScroll.current = window.scrollY;
			openedFromList.current = fromList ? id : null;
			setChosen(id);
			// A search still waiting for its pause belongs to the list entry: write it there now,
			// or its late update would cancel this navigation and Back would forget it.
			clearTimeout(timer.current);
			const q = typed.current.trim() || undefined;
			written.current = q ?? "";
			if ((q ?? "") !== (now.get("q") ?? "")) update({ q });
			router.push(catalogHref(now, { q, table: id, tab: undefined }), {
				scroll: false,
			});
		},
		[router, update],
	);
	const closeDetail = () => {
		if (openedFromList.current === selected) router.back();
		else update({ table: undefined, tab: undefined });
	};
	// Closing the detail removes the focused heading; hand focus back to the row it came from.
	const previous = useRef(selected);
	useEffect(() => {
		const closed = previous.current;
		previous.current = selected;
		if (!closed || selected) return;
		setChosen(null);
		if (document.activeElement !== document.body) return;
		const rows = document.querySelectorAll<HTMLElement>("[data-dataset]");
		[...rows].find((row) => row.dataset.dataset === closed)?.focus({ preventScroll: true });
	}, [selected]);
	// On a narrow screen the detail replaces the list; put the reader back where they were.
	useLayoutEffect(() => {
		if (!window.matchMedia?.("(max-width: 1099px)").matches) return;
		if (selected) window.scrollTo(0, 0);
		else if (listScroll.current !== null) window.scrollTo(0, listScroll.current);
	}, [selected]);
	// Opening a dataset narrows the list, so bring its row back into view. Only the list scrolls.
	const listBox = useRef<HTMLDivElement>(null);
	const listReady = Boolean(inventory);
	useEffect(() => {
		const box = listBox.current;
		if (!selected || !listReady || !box) return;
		const rows = box.querySelectorAll<HTMLElement>("[data-dataset]");
		const row = [...rows].find((node) => node.dataset.dataset === selected)?.closest("tr");
		if (!row) return;
		const view = box.getBoundingClientRect();
		const place = row.getBoundingClientRect();
		if (place.top < view.top + 40 || place.bottom > view.bottom)
			box.scrollTop += place.top - view.top - 80;
	}, [selected, listReady]);
	const setTab = (tab: string) => update({ tab: tab === "overview" ? undefined : tab });
	const clearFilters = () => {
		// A search still waiting for its pause would come back after the clear.
		clearTimeout(timer.current);
		written.current = "";
		setText("");
		update(CLEAR_FILTERS);
	};
	const filterLabel = wide ? "flex items-center gap-1.5" : "flex min-w-0 flex-col gap-1";
	const behindDetail = selected ? "max-[1100px]:hidden" : "";

	return (
		<>
			<div className={`flex flex-col gap-4 ${behindDetail}`}>
				<PageTitle eyebrow="Catalog" title="Data catalog">
					<p>Tables and views in the configured catalog. Open one to see its details.</p>
				</PageTitle>
				{facets.data?.coverage === "complete" && facetItems.length > 0 && (
					<CatalogSummary items={facetItems} />
				)}
			</div>
			<div
				className={`grid min-w-0 items-start gap-5 max-[1100px]:grid-cols-1 ${wide ? "grid-cols-1" : "grid-cols-[minmax(0,4fr)_minmax(0,8fr)]"}`}
			>
				<section
					className={`flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-sm split:sticky split:top-20 split:max-h-[calc(100dvh-6rem)] ${behindDetail}`}
				>
					<header
						className={`flex gap-2.5 border-b border-line p-3 ${wide ? "flex-wrap items-center gap-x-4" : "flex-col"}`}
					>
						<label
							className={`flex items-center gap-2 rounded-md border border-line bg-bg px-2.5 py-1.5 focus-within:border-accent ${wide ? "min-w-72 flex-1" : ""}`}
						>
							<Search size={15} className="text-muted" aria-hidden="true" />
							<input
								value={text}
								onChange={(event) => search(event.target.value)}
								placeholder="Search table, column or description"
								aria-label="Search the catalog"
								className="min-w-0 flex-1 bg-transparent outline-none"
							/>
						</label>
						<div
							className={`text-xs ${wide ? "flex flex-wrap items-center gap-3" : "grid grid-cols-2 gap-2"}`}
						>
							<label className={filterLabel}>
								Namespace
								<select
									value={filters.namespace ?? ""}
									onChange={(event) => update({ namespace: event.target.value })}
									className="min-h-9 min-w-0 rounded-md border border-line bg-surface px-2 font-mono"
								>
									<option value="">all namespaces</option>
									{namespaces.map((name) => (
										<option key={name} value={name}>
											{name}
										</option>
									))}
								</select>
							</label>
							<label className={filterLabel}>
								Kind
								<select
									value={filters.kind ?? ""}
									onChange={(event) => update({ kind: event.target.value })}
									className="min-h-9 min-w-0 rounded-md border border-line bg-surface px-2 font-mono"
								>
									<option value="">all kinds</option>
									{kinds.map((name) => (
										<option key={name} value={name}>
											{kindLabel(name)}
										</option>
									))}
								</select>
							</label>
						</div>
						{facets.isError ? (
							<p className="text-xs text-muted">
								Namespace and kind options are unavailable. Current filters still
								apply.
							</p>
						) : facets.data?.coverage === "partial" ? (
							<p className="text-xs text-muted">
								Namespace and kind options list the available results only.
							</p>
						) : null}
						<div className="flex flex-wrap items-center gap-1.5">
							<fieldset aria-label="Tier" className="flex">
								<Chip
									pressed={filters.tier === undefined}
									onClick={() => update({ tier: undefined })}
									shape="rounded-l-md"
								>
									all tiers
								</Chip>
								{CATALOG_TIERS.map((name, index) => (
									<Chip
										key={name}
										pressed={filters.tier === name}
										onClick={() => update({ tier: name })}
										shape={
											index === CATALOG_TIERS.length - 1
												? "-ml-px rounded-r-md"
												: "-ml-px"
										}
									>
										<TierDot tier={name} />
										{name}
									</Chip>
								))}
							</fieldset>
							<Chip
								pressed={Boolean(filters.pii)}
								onClick={() => update({ pii: filters.pii ? undefined : "true" })}
							>
								has PII
							</Chip>
							<Chip
								pressed={Boolean(filters.federated)}
								onClick={() =>
									update({ federated: filters.federated ? undefined : "true" })
								}
							>
								federated_
							</Chip>
							<Chip
								pressed={filters.includeExample === true}
								onClick={() => {
									const next = !filters.includeExample;
									setShowExamples(next);
									update({ examples: next ? "true" : undefined });
								}}
							>
								examples
							</Chip>
							{hasActiveFilters(filters) && (
								<button
									type="button"
									className="inline-flex h-8 items-center text-xs text-accent underline hover:decoration-2 max-[1100px]:h-11"
									onClick={clearFilters}
								>
									Clear filters
								</button>
							)}
						</div>
					</header>
					{list.isPending ? (
						<output className="block p-4">
							<span className="sr-only">Loading catalog…</span>
							<div className="space-y-3">
								{["r1", "r2", "r3", "r4", "r5"].map((id) => (
									<Skeleton key={id} className="h-10 w-full" />
								))}
							</div>
						</output>
					) : null}
					{list.isError && (
						<div role="alert" className="p-4 text-bad">
							<p>
								{accessDeniedMessage(list.error, "the catalog") ??
									"Catalog unavailable."}
								{list.data &&
									!updating &&
									" Previous results were hidden after the refresh failed."}
							</p>
							{isRetryable(list.error) && (
								<button
									type="button"
									className="underline"
									onClick={() => void list.refetch()}
								>
									Retry catalog
								</button>
							)}
						</div>
					)}
					{inventory?.coverage === "partial" && (
						<InventoryNotice inventory={inventory} refreshing={list.isFetching} />
					)}
					{inventory ? (
						<ListBox box={listBox} updating={updating}>
							<table className="metadata-table" aria-label="Catalog tables">
								<thead>
									<tr>
										<SortableTh column="id" sort={sort} onSort={setSort}>
											Dataset
										</SortableTh>
										{wide && <th scope="col">Description</th>}
										<SortableTh column="owner" sort={sort} onSort={setSort}>
											Owner
										</SortableTh>
										{wide && (
											<SortableTh
												column="columns"
												sort={sort}
												onSort={setSort}
												align="right"
											>
												Columns
											</SortableTh>
										)}
										{hasRowCounts && (
											<SortableTh
												column="rows"
												sort={sort}
												onSort={setSort}
												align="right"
											>
												Rows
											</SortableTh>
										)}
									</tr>
								</thead>
								<tbody>
									{inventory.items.length === 0 && (
										<tr>
											<td colSpan={columnCount} className="text-muted">
												{inventory.coverage === "partial"
													? "No matches in the available results. Other tables may be missing."
													: "No table matches these filters."}
											</td>
										</tr>
									)}
									{items.map((item) => (
										<tr
											key={item.id}
											className={item.id === selected ? "bg-accent-soft" : ""}
										>
											<td>
												<button
													type="button"
													aria-label={item.id}
													data-dataset={item.id}
													onClick={() => open(item.id)}
													aria-current={
														item.id === selected ? "true" : undefined
													}
													className="link text-left font-mono text-xs font-semibold break-words"
												>
													<Breakable text={item.id} />
												</button>
												<div className="mt-1.5 flex flex-wrap gap-1">
													<TierTag tier={item.tier} />
													<Tag>{kindLabel(item.kind)}</Tag>
													{item.federated && (
														<Tag tone="info">federated</Tag>
													)}
													{item.declared === false && <UndeclaredTag />}
													{item.has_pii && <Tag tone="warn">PII</Tag>}
													{item.example && <Tag>example</Tag>}
												</div>
											</td>
											{wide && (
												<td className="max-w-xl text-muted">
													<span
														className="line-clamp-2"
														title={item.description || undefined}
													>
														{item.description || "Not described"}
													</span>
												</td>
											)}
											<td className="text-xs text-muted">
												{item.owner || "Not declared"}
											</td>
											{wide && (
												<td className="text-right tabular-nums text-muted">
													{item.column_count || "—"}
												</td>
											)}
											{hasRowCounts && (
												<td className="whitespace-nowrap text-right font-mono text-xs text-muted">
													{formatCount(item.rows)}
												</td>
											)}
										</tr>
									))}
								</tbody>
							</table>
						</ListBox>
					) : null}
					{inventory &&
					(inventory.coverage === "complete" || inventory.items.length > 0) ? (
						<footer className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line px-3 py-2 text-xs text-muted">
							<span className="font-mono">
								{updating
									? "Updating…"
									: `${inventory.items.length} ${inventory.coverage === "partial" ? "available match(es)" : "table(s)"}`}
							</span>
							{inventory.coverage === "complete" && (
								<InventoryNotice
									inventory={inventory}
									refreshing={list.isFetching && !updating}
									className="flex flex-wrap gap-x-2 text-xs"
								/>
							)}
						</footer>
					) : null}
				</section>
				{selected ? (
					<div
						key={selected}
						className="min-w-0 min-[1100px]:sticky min-[1100px]:top-20 min-[1100px]:max-h-[calc(100dvh-6rem)] min-[1100px]:overflow-y-auto min-[1100px]:pb-44"
					>
						<button
							type="button"
							className="mb-2 inline-flex min-h-11 items-center gap-2 text-sm text-accent min-[1100px]:hidden"
							onClick={closeDetail}
						>
							<ArrowLeft size={16} aria-hidden="true" />
							Back to results
						</button>
						<TableDetail
							id={selected}
							onOpen={open}
							tab={params.get("tab")}
							onTab={setTab}
							onClose={closeDetail}
							focusOnLoad={chosen === selected}
						/>
					</div>
				) : null}
			</div>
		</>
	);
}
