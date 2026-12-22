"use client";

import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { specsApi } from "@/lib/api";
import type { CheckOrigin } from "@/lib/spec-types";
import { useUrlFilters } from "@/lib/use-url-filters";
import { ChecksTable, ORIGIN_LABEL } from "./checks-table";
import { Empty, LoadError, PageHeader } from "./shared";

const SEVERITIES = ["error", "warning", "not stated"];

export function QualityHeader() {
	return (
		<PageHeader title="Data quality">
			Quality rules declared in Morax: data contracts and job expectations assets. These are
			the rules a ch-expectations hook will run, not results.
		</PageHeader>
	);
}

export function QualityView() {
	const { get, set } = useUrlFilters();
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
					(!severity || (check.severity ?? "not stated") === severity),
			),
		[data, origin, severity],
	);
	const datasets = new Set(checks.map((check) => check.table ?? ""));

	return (
		<div className="flex flex-col gap-5">
			<QualityHeader />
			{isPending ? (
				<LoadingSkeleton label="Loading declared rules..." />
			) : isError ? (
				<LoadError
					title="Unable to load quality rules"
					error={error}
					onRetry={() => void refetch()}
				/>
			) : (
				<>
					<div
						role="note"
						className="rounded-md border border-line bg-warn-soft p-3 text-sm text-ink"
					>
						{data.note}
					</div>
					<div className="flex flex-wrap items-center gap-3">
						<select
							aria-label="Filter origin"
							className="rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink"
							value={origin}
							onChange={(event) => set({ origin: event.target.value })}
						>
							<option value="">All origins</option>
							{(Object.keys(ORIGIN_LABEL) as CheckOrigin[]).map((value) => (
								<option key={value} value={value}>
									{ORIGIN_LABEL[value]}
								</option>
							))}
						</select>
						<select
							aria-label="Filter severity"
							className="rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink"
							value={severity}
							onChange={(event) => set({ severity: event.target.value })}
						>
							<option value="">All severities</option>
							<option value="error">error</option>
							<option value="warning">warning</option>
							<option value="not stated">not stated</option>
						</select>
					</div>
					{checks.length === 0 ? (
						<Empty title="No declared rules">
							No visible contract or expectations asset declares a rule for this
							filter.
						</Empty>
					) : (
						<ChecksTable checks={checks} showTable />
					)}
					<p className="text-xs text-muted">
						{checks.length} declared rules on {datasets.size} datasets
					</p>
				</>
			)}
		</div>
	);
}
