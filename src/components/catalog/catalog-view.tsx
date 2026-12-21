"use client";

import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { accessDeniedMessage, isRetryable } from "@/lib/access-error";
import { catalogApi } from "@/lib/api";
import {
	CATALOG_TIERS,
	CLEAR_FILTERS,
	catalogHref,
	hasActiveFilters,
	readCatalogFilters,
} from "@/lib/catalog-url";
import { formatCount } from "@/lib/format";
import { Tag, TierTag, UndeclaredTag } from "./badges";
import { CatalogSummary } from "./catalog-summary";
import { InventoryNotice } from "./inventory-notice";
import { TableDetail } from "./table-detail";

function Chip({
	pressed,
	onClick,
	children,
}: {
	pressed: boolean;
	onClick: () => void;
	children: React.ReactNode;
}) {
	return (
		<button
			type="button"
			aria-pressed={pressed}
			onClick={onClick}
			className={`inline-flex min-h-11 items-center rounded-full border px-3 font-mono text-[13px] ${
				pressed
					? "border-accent bg-accent font-bold text-accent-ink"
					: "border-line bg-surface"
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

export function CatalogView() {
	const router = useRouter();
	const params = useSearchParams();
	const selected = params.get("table");

	// The URL is the only source of filter state, so a link or reload restores the same view.
	const filters = readCatalogFilters(params);
	const latest = useRef(params);
	latest.current = params;
	const update = useCallback(
		(changes: Record<string, string | undefined>) =>
			router.replace(catalogHref(latest.current, changes), { scroll: false }),
		[router],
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
		queryKey: ["catalog-inventory", filters],
		queryFn: () => catalogApi.inventory(filters),
		retry: false,
	});
	const inventory = list.isError ? undefined : list.data;

	// Options come from the unfiltered inventory (same cache entry as the default view).
	const facetFilters = { includeExample: filters.includeExample };
	const facets = useQuery({
		queryKey: ["catalog-inventory", facetFilters],
		queryFn: () => catalogApi.inventory(facetFilters),
		retry: false,
	});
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
	const open = useCallback(
		(id: string) => {
			setChosen(id);
			update({ table: id, tab: undefined });
		},
		[update],
	);

	return (
		<>
			<header className="space-y-2 rounded-xl border border-hl/40 bg-hero p-6 text-hero-ink shadow-sm">
				<p className="font-mono text-[11.5px] uppercase tracking-[0.1em] opacity-80">
					Catalog
				</p>
				<h1 className="text-[28px] text-hero-ink">Data catalog</h1>
				<p className="max-w-[66ch] text-[15px] opacity-90">
					Browse tables and views in the configured catalog. Coverage reflects the catalog
					source.
				</p>
			</header>
			{facets.data?.coverage === "complete" && facetItems.length > 0 && (
				<CatalogSummary items={facetItems} />
			)}
			<div className="grid min-w-0 grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-start gap-5 max-[1100px]:grid-cols-1">
				<section className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-surface shadow-sm">
					<header className="flex flex-col gap-2.5 border-b border-line p-3">
						<label className="flex items-center gap-2 rounded-md border border-line bg-bg px-2.5 py-1.5">
							<Search size={15} className="text-muted" aria-hidden="true" />
							<input
								value={text}
								onChange={(event) => search(event.target.value)}
								placeholder="Search table, column or description"
								aria-label="Search the catalog"
								className="min-w-0 flex-1 bg-transparent outline-none"
							/>
						</label>
						<div className="flex flex-wrap items-center gap-2 text-xs">
							<label className="flex items-center gap-1.5">
								Namespace
								<select
									value={filters.namespace ?? ""}
									onChange={(event) => update({ namespace: event.target.value })}
									className="min-h-9 rounded-md border border-line bg-surface px-2 font-mono"
								>
									<option value="">all namespaces</option>
									{namespaces.map((name) => (
										<option key={name} value={name}>
											{name}
										</option>
									))}
								</select>
							</label>
							<label className="flex items-center gap-1.5">
								Kind
								<select
									value={filters.kind ?? ""}
									onChange={(event) => update({ kind: event.target.value })}
									className="min-h-9 rounded-md border border-line bg-surface px-2 font-mono"
								>
									<option value="">all kinds</option>
									{kinds.map((name) => (
										<option key={name} value={name}>
											{kindLabel(name)}
										</option>
									))}
								</select>
							</label>
							{hasActiveFilters(filters) && (
								<button
									type="button"
									className="text-accent underline"
									onClick={() => update(CLEAR_FILTERS)}
								>
									Clear filters
								</button>
							)}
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
						<div className="flex flex-wrap gap-1.5">
							<Chip
								pressed={filters.tier === undefined}
								onClick={() => update({ tier: undefined })}
							>
								all tiers
							</Chip>
							{CATALOG_TIERS.map((name) => (
								<Chip
									key={name}
									pressed={filters.tier === name}
									onClick={() => update({ tier: name })}
								>
									{name}
								</Chip>
							))}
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
								pressed={filters.includeExample !== false}
								onClick={() =>
									update({
										examples:
											filters.includeExample === false ? undefined : "false",
									})
								}
							>
								examples
							</Chip>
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
					{inventory && (
						<InventoryNotice inventory={inventory} refreshing={list.isFetching} />
					)}
					{inventory ? (
						<div className="overflow-x-auto">
							<table className="metadata-table" aria-label="Catalog tables">
								<thead>
									<tr>
										<th>Dataset</th>
										<th>Owner</th>
										<th>Rows</th>
									</tr>
								</thead>
								<tbody>
									{inventory.items.length === 0 && (
										<tr>
											<td colSpan={3} className="text-muted">
												{inventory.coverage === "partial"
													? "No matches in the available results. Other tables may be missing."
													: "No table matches these filters."}
											</td>
										</tr>
									)}
									{inventory.items.map((item) => (
										<tr
											key={item.id}
											className={item.id === selected ? "bg-accent-soft" : ""}
										>
											<td>
												<button
													type="button"
													onClick={() => open(item.id)}
													aria-current={
														item.id === selected ? "true" : undefined
													}
													className="text-left font-mono text-xs font-semibold text-accent hover:underline"
												>
													{item.id}
												</button>
												<div className="mt-1.5 flex flex-wrap gap-1">
													<TierTag tier={item.tier} />
													<Tag tone="info">{kindLabel(item.kind)}</Tag>
													{item.federated && (
														<Tag tone="info">federated</Tag>
													)}
													{item.declared === false && <UndeclaredTag />}
													{item.has_pii && <Tag tone="warn">PII</Tag>}
													{item.example && <Tag>example</Tag>}
												</div>
											</td>
											<td className="text-xs text-muted">
												{item.owner || "Not declared"}
											</td>
											<td className="whitespace-nowrap font-mono text-xs text-muted">
												{formatCount(item.rows)}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					) : null}
					{inventory &&
					(inventory.coverage === "complete" || inventory.items.length > 0) ? (
						<footer className="border-t border-line px-3 py-2 font-mono text-xs text-muted">
							{inventory.items.length}{" "}
							{inventory.coverage === "partial" ? "available match(es)" : "table(s)"}
						</footer>
					) : null}
				</section>
				{selected ? (
					<TableDetail
						key={`${selected}:${params.get("tab") ?? "overview"}`}
						id={selected}
						onOpen={open}
						initialTab={params.get("tab")}
						focusOnLoad={chosen === selected}
					/>
				) : (
					<section className="rounded-lg border border-dashed border-line bg-surface2 p-10 text-center text-muted">
						Select a table to inspect its overview, schema, ontology and governance.
					</section>
				)}
			</div>
		</>
	);
}
