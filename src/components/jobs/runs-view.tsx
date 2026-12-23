"use client";

import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { DataTable } from "@/components/ui/data-table";
import { PageTitle } from "@/components/ui/page-title";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { ApiError, runsApi } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import { useUrlFilters } from "@/lib/use-url-filters";
import { JobLink } from "./job-link";
import { RunStatus, Timestamp } from "./run-status";

export function RunsView() {
	// In the address, so returning from a job shows the same window.
	const { get, set } = useUrlFilters();
	const asked = Number(get("offset"));
	const offset = Number.isSafeInteger(asked) && asked > 0 ? asked : 0;
	const setOffset = (value: number) => set({ offset: value ? String(value) : "" });
	const runs = useQuery({
		queryKey: ["workspace-runs", offset],
		queryFn: () => runsApi.list(offset),
		retry: false,
	});
	const data = runs.data;
	return (
		<div className="space-y-5">
			<PageTitle
				eyebrow="BATCH"
				title="Runs"
				aside={
					<button
						type="button"
						disabled={runs.isFetching}
						onClick={() => runs.refetch()}
						className="inline-flex h-10 items-center gap-2 rounded-md border border-line bg-surface px-3 hover:border-accent disabled:opacity-40"
					>
						<RefreshCw size={15} aria-hidden="true" />
						Refresh history
					</button>
				}
			>
				<p>
					Airflow execution history for known Morax jobs you can read, ordered by the time
					each run was eligible to start. This view never triggers a job.
				</p>
			</PageTitle>
			{runs.isPending ? (
				<LoadingSkeleton label="Loading run history…" />
			) : runs.isError ? (
				<p role="alert" className="rounded-lg border border-line bg-surface p-5">
					{runs.error instanceof ApiError && runs.error.status === 404
						? "Run history is disabled by the operator."
						: runs.error instanceof ApiError && runs.error.status === 403
							? "You do not have permission to read run history."
							: "Run history is unavailable. Retry using Refresh history."}
				</p>
			) : (
				data && (
					<>
						{data.runs.length === 0 ? (
							<p className="rounded-lg border border-line bg-surface p-5 text-muted">
								No visible runs in this history window. Use Next when available to
								check older history.
							</p>
						) : (
							<DataTable label="Workspace runs">
								<thead>
									<tr>
										<th scope="col">Job</th>
										<th scope="col">Run</th>
										<th scope="col">State</th>
										<th scope="col">Started at</th>
										<th scope="col">Duration</th>
									</tr>
								</thead>
								<tbody>
									{data.runs.map((run) => (
										<tr key={`${run.job_id}:${run.run_id}`}>
											<td>
												<JobLink id={run.job_id} />
											</td>
											<td className="font-mono">{run.run_id}</td>
											<td>
												<RunStatus state={run.state} />
											</td>
											<td className="whitespace-nowrap tabular-nums">
												<Timestamp
													value={run.started_at}
													empty="Not started"
												/>
											</td>
											<td className="whitespace-nowrap tabular-nums text-muted">
												{formatDuration(run.started_at, run.ended_at) ??
													"—"}
											</td>
										</tr>
									))}
								</tbody>
							</DataTable>
						)}
						{data.truncated && (
							<p>
								History browsing limit reached. Open a job for its execution
								history.
							</p>
						)}
					</>
				)
			)}
			{/* A failed first page has nothing to page through. */}
			{runs.isError && offset === 0 ? null : (
				<>
					<nav aria-label="Run history pages" className="flex items-center gap-3">
						<button
							type="button"
							className="rounded-md border border-line px-3 py-2 disabled:opacity-40"
							disabled={offset === 0 || runs.isFetching}
							onClick={() => setOffset(Math.max(0, offset - 20))}
						>
							Previous
						</button>
						<span>History window {Math.floor(offset / 20) + 1}</span>
						<button
							type="button"
							className="rounded-md border border-line px-3 py-2 disabled:opacity-40"
							disabled={runs.isFetching || runs.isError || data?.next_offset == null}
							onClick={() => {
								if (data?.next_offset != null) setOffset(data.next_offset);
							}}
						>
							Next
						</button>
					</nav>
					<p className="text-sm text-muted">
						Some windows may contain no visible jobs. New runs can shift history between
						refreshes.
					</p>
				</>
			)}
		</div>
	);
}
