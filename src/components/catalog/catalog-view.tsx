"use client";

import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { catalogApi } from "@/lib/api";
import { formatCount } from "@/lib/format";
import type { CatalogFilters } from "@/lib/types";
import { Tag, TierTag, UndeclaredTag } from "./badges";
import { InventoryNotice } from "./inventory-notice";
import { TableDetail } from "./table-detail";

const TIERS = ["bronze", "silver", "gold"];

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
			className={`rounded-sm border px-2 py-0.5 font-mono text-[12px] ${
				pressed
					? "border-accent bg-accent font-bold text-accent-ink"
					: "border-line bg-surface"
			}`}
		>
			{children}
		</button>
	);
}

function useDebounced<T>(value: T, ms: number): T {
	const [debounced, setDebounced] = useState(value);
	useEffect(() => {
		const timer = setTimeout(() => setDebounced(value), ms);
		return () => clearTimeout(timer);
	}, [value, ms]);
	return debounced;
}

export function CatalogView() {
	const router = useRouter();
	const params = useSearchParams();
	const selected = params.get("table");

	const [text, setText] = useState("");
	const [tier, setTier] = useState<string | undefined>();
	const [pii, setPii] = useState(false);
	const [federated, setFederated] = useState(false);
	const [examples, setExamples] = useState(true);
	const q = useDebounced(text, 250);

	const filters: CatalogFilters = {
		q: q || undefined,
		tier,
		pii: pii || undefined,
		federated: federated || undefined,
		includeExample: examples,
	};
	const list = useQuery({
		queryKey: ["catalog-inventory", filters],
		queryFn: () => catalogApi.inventory(filters),
		retry: false,
	});

	const inventory = list.isError ? undefined : list.data;

	const open = useCallback(
		(id: string) =>
			router.replace(`/catalog?table=${encodeURIComponent(id)}`, { scroll: false }),
		[router],
	);

	return (
		<>
			<div>
				<h1 className="text-[28px]">Data catalog</h1>
				<p className="mt-2 max-w-[66ch] text-[15px] text-muted">
					Browse tables and views in the configured catalog. Coverage reflects the catalog
					source.
				</p>
			</div>
			<div className="grid min-w-0 grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-start gap-5 max-[1100px]:grid-cols-1">
				<section className="flex min-w-0 flex-col rounded-lg border border-line bg-surface">
					<header className="flex flex-col gap-2.5 border-b border-line p-3">
						<label className="flex items-center gap-2 rounded-md border border-line bg-bg px-2.5 py-1.5">
							<Search size={15} className="text-muted" aria-hidden="true" />
							<input
								value={text}
								onChange={(event) => setText(event.target.value)}
								placeholder="Search table, column or description"
								aria-label="Search the catalog"
								className="min-w-0 flex-1 bg-transparent outline-none"
							/>
						</label>
						<div className="flex flex-wrap gap-1.5">
							<Chip pressed={tier === undefined} onClick={() => setTier(undefined)}>
								all tiers
							</Chip>
							{TIERS.map((name) => (
								<Chip
									key={name}
									pressed={tier === name}
									onClick={() => setTier(name)}
								>
									{name}
								</Chip>
							))}
							<Chip pressed={pii} onClick={() => setPii(!pii)}>
								has PII
							</Chip>
							<Chip pressed={federated} onClick={() => setFederated(!federated)}>
								federated_
							</Chip>
							<Chip pressed={examples} onClick={() => setExamples(!examples)}>
								examples
							</Chip>
						</div>
					</header>
					{list.isPending ? <p className="p-4 text-muted">Loading…</p> : null}
					{list.isError && (
						<div role="alert" className="p-4 text-bad">
							<p>
								Catalog unavailable.
								{list.data &&
									" Previous results were hidden after the refresh failed."}
							</p>
							<button
								type="button"
								className="underline"
								onClick={() => void list.refetch()}
							>
								Retry catalog
							</button>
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
													className="text-left font-mono text-[12px] font-semibold text-accent hover:underline"
												>
													{item.id}
												</button>
												<div className="mt-1.5 flex flex-wrap gap-1">
													<TierTag tier={item.tier} />
													<Tag tone="info">
														{item.kind.replace("_", " ")}
													</Tag>
													{item.federated && (
														<Tag tone="info">federated</Tag>
													)}
													{item.declared === false && <UndeclaredTag />}
													{item.has_pii && <Tag tone="warn">PII</Tag>}
													{item.example && <Tag>example</Tag>}
												</div>
											</td>
											<td className="text-[11px] text-muted">
												{item.owner || "Not declared"}
											</td>
											<td className="whitespace-nowrap font-mono text-[11px] text-muted">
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
						<footer className="border-t border-line px-3 py-2 font-mono text-[11px] text-muted">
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
					/>
				) : (
					<section className="rounded-lg border border-dashed border-line p-8 text-center text-muted">
						Select a table to inspect its overview, schema, ontology and governance.
					</section>
				)}
			</div>
		</>
	);
}
