"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Tag } from "@/components/catalog/badges";
import { JobLink } from "@/components/jobs/job-link";
import { Breakable } from "@/components/ui/breakable";
import { DataTable, SortableTh } from "@/components/ui/data-table";
import { FilterSelect, SearchBox } from "@/components/ui/filters";
import { LoadError } from "@/components/ui/load-error";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { contractsQuery } from "@/lib/queries";
import { parseSort, type SortColumns, sortRows } from "@/lib/sort";
import type { ContractSummary } from "@/lib/spec-types";
import { useUrlFilters, useUrlSearch } from "@/lib/use-url-filters";
import { Empty, PageHeader } from "./shared";

const SORT_COLUMNS: SortColumns<ContractSummary> = {
	dataset: (row) => row.dataset,
	status: (row) => row.status,
	effective: (row) => row.effective_from,
	checks: (row) => row.check_count,
};
const NO_STATUS = "not stated";

export function ContractsHeader() {
	return (
		<PageHeader title="Data contracts">
			The contract.yaml files declared next to Morax resources: version, status, SLA and the
			quality rules a ch-expectations hook reads. Read-only; a change is a merge request to
			Morax.
		</PageHeader>
	);
}

export function ContractsView() {
	const { get, set } = useUrlFilters();
	const [search, setSearch] = useUrlSearch();
	const status = get("status");
	const sort = parseSort(get("sort"), SORT_COLUMNS);
	const setSort = (value: string) => set({ sort: value });
	const { data, isPending, isError, error, refetch } = useQuery(contractsQuery());
	const statuses = [...new Set([...(data ?? []).map((row) => row.status ?? NO_STATUS), status])]
		.filter(Boolean)
		.sort();
	const query = search.trim().toLowerCase();
	const rows = sortRows(
		(data ?? []).filter(
			(row) =>
				(!status || (row.status ?? NO_STATUS) === status) &&
				[row.dataset, row.namespace, row.description, ...row.enforced_by].some((value) =>
					value.toLowerCase().includes(query),
				),
		),
		sort,
		SORT_COLUMNS,
	);

	return (
		<div className="flex flex-col gap-5">
			<ContractsHeader />
			{isPending ? (
				<LoadingSkeleton label="Loading data contracts..." />
			) : isError ? (
				<LoadError
					title="Unable to load data contracts"
					subject="Morax metadata"
					error={error}
					onRetry={() => void refetch()}
				/>
			) : data.length === 0 ? (
				<Empty title="No data contracts declared">
					Morax has no contract.yaml under resources/.
				</Empty>
			) : (
				<>
					<div className="flex flex-wrap items-center gap-3">
						<SearchBox
							label="Search contracts"
							placeholder="Search datasets, descriptions or jobs…"
							value={search}
							onChange={setSearch}
						/>
						<FilterSelect
							label="Filter status"
							all="All statuses"
							value={status}
							options={statuses}
							onChange={(value) => set({ status: value })}
						/>
					</div>
					{rows.length === 0 ? (
						<Empty title="No contracts found">
							Try changing your search or status.
						</Empty>
					) : (
						<DataTable label="Data contracts">
							<thead>
								<tr>
									<SortableTh column="dataset" sort={sort} onSort={setSort}>
										Dataset
									</SortableTh>
									<th scope="col">Version</th>
									<SortableTh column="status" sort={sort} onSort={setSort}>
										Status
									</SortableTh>
									<SortableTh column="effective" sort={sort} onSort={setSort}>
										Effective from
									</SortableTh>
									<SortableTh
										column="checks"
										sort={sort}
										onSort={setSort}
										align="right"
									>
										Declared checks
									</SortableTh>
									<th scope="col">Read by</th>
								</tr>
							</thead>
							<tbody>
								{rows.map((row) => (
									<tr key={row.dataset}>
										<td>
											<Link
												href={`/contracts/${encodeURIComponent(row.dataset)}`}
												aria-label={row.dataset}
												className="font-mono text-[13px] font-medium text-accent break-words hover:underline"
											>
												<Breakable text={row.dataset} />
											</Link>
											<div className="mt-1 max-w-md text-xs text-muted">
												{row.description}
											</div>
										</td>
										<td className="whitespace-nowrap font-mono">
											{row.version || "—"}
										</td>
										<td>
											<Tag tone={row.status === "active" ? "ok" : "neutral"}>
												{row.status ?? "not stated"}
											</Tag>
										</td>
										<td className="whitespace-nowrap text-muted">
											{row.effective_from ?? "—"}
										</td>
										<td className="text-right tabular-nums text-muted">
											{row.check_count}
										</td>
										<td className="font-mono text-xs text-muted">
											{row.enforced_by.length
												? row.enforced_by.map((job) => (
														<JobLink
															key={job}
															id={job}
															className="block"
														/>
													))
												: "no visible hook"}
										</td>
									</tr>
								))}
							</tbody>
						</DataTable>
					)}
					<p className="text-xs text-muted">
						Showing {rows.length} of {data.length} data contracts
					</p>
				</>
			)}
		</div>
	);
}
