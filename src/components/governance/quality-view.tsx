"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { FilterSelect, SearchBox } from "@/components/ui/filters";
import { LoadError } from "@/components/ui/load-error";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { specsApi } from "@/lib/api";
import { parseSort, type SortColumns, sortRows } from "@/lib/sort";
import type { CheckOrigin, DeclaredCheck } from "@/lib/spec-types";
import { useUrlFilters, useUrlSearch } from "@/lib/use-url-filters";
import { ChecksTable, ORIGIN_LABEL } from "./checks-table";
import { Empty, PageHeader } from "./shared";

const SORT_COLUMNS: SortColumns<DeclaredCheck> = {
	check: (check) => check.name,
	dataset: (check) => check.table,
	severity: (check) => check.severity,
};
const SEVERITIES = ["error", "warning", "not stated"];

export function QualityHeader() {
	return (
		<PageHeader title="Data quality">
			The rules Morax declares in data contracts and job expectations assets, for a
			ch-expectations hook to run.
		</PageHeader>
	);
}

export function QualityView() {
	const { get, set } = useUrlFilters();
	const [search, setSearch] = useUrlSearch();
	const query = search.trim().toLowerCase();
	// Only offered values count; anything else in the address means no filter.
	const origin = Object.hasOwn(ORIGIN_LABEL, get("origin")) ? (get("origin") as CheckOrigin) : "";
	const severity = SEVERITIES.includes(get("severity")) ? get("severity") : "";
	const { data, isPending, isError, error, refetch } = useQuery({
		queryKey: ["quality"],
		queryFn: () => specsApi.quality(),
	});

	const checks = useMemo(
		() =>
			(data?.checks ?? []).filter(
				(check) =>
					(!origin || check.origin === origin) &&
					(!severity || (check.severity ?? "not stated") === severity) &&
					[check.name, check.table, check.column, check.type, check.description].some(
						(value) => value?.toLowerCase().includes(query),
					),
			),
		[data, origin, severity, query],
	);
	const sort = parseSort(get("sort"), SORT_COLUMNS);
	const datasets = new Set(checks.map((check) => check.table ?? ""));

	return (
		<div className="flex flex-col gap-4">
			<QualityHeader />
			{isPending ? (
				<LoadingSkeleton label="Loading declared rules..." />
			) : isError ? (
				<LoadError
					title="Unable to load quality rules"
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
							label="Search rules"
							placeholder="Search checks, datasets or columns…"
							value={search}
							onChange={setSearch}
						/>
						<FilterSelect
							label="Filter origin"
							all="All origins"
							value={origin}
							options={(Object.keys(ORIGIN_LABEL) as CheckOrigin[]).map((value) => ({
								value,
								label: ORIGIN_LABEL[value],
							}))}
							onChange={(value) => set({ origin: value })}
						/>
						<FilterSelect
							label="Filter severity"
							all="All severities"
							value={severity}
							options={SEVERITIES}
							onChange={(value) => set({ severity: value })}
						/>
					</div>
					{checks.length === 0 ? (
						<Empty title="No declared rules">
							No visible contract or expectations asset declares a rule for this
							filter.
						</Empty>
					) : (
						<ChecksTable
							checks={sortRows(checks, sort, SORT_COLUMNS)}
							showTable
							sort={sort}
							onSort={(value) => set({ sort: value })}
						/>
					)}
					<p className="text-xs text-muted">
						{checks.length} declared {checks.length === 1 ? "rule" : "rules"} on{" "}
						{datasets.size} {datasets.size === 1 ? "dataset" : "datasets"}
					</p>
				</>
			)}
		</div>
	);
}
