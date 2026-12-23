"use client";

import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import Link from "next/link";
import { DataTable } from "@/components/ui/data-table";
import { LoadError } from "@/components/ui/load-error";
import { PageTitle } from "@/components/ui/page-title";
import { RecordName } from "@/components/ui/record-name";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { isNotFound } from "@/lib/access-error";
import { airflowProblem } from "@/lib/airflow-error";
import { runsApi } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import { useUrlFilters } from "@/lib/use-url-filters";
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
		<div className="space-y-4">
			<PageTitle
				title="Runs"
				aside={
					<button
						type="button"
						disabled={runs.isFetching}
						onClick={() => runs.refetch()}
						className="btn"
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
				<LoadError
					title="Run history unavailable"
					subject="run history"
					error={runs.error}
					message={
						isNotFound(runs.error)
							? "Run history is disabled by the operator."
							: (airflowProblem(runs.error) ?? "Run history could not be read.")
					}
					onRetry={() => void runs.refetch()}
				/>
			) : (
				data && (
					<>
						{data.runs.length === 0 ? (
							<p className="card p-5 text-muted">
								No visible runs in this history window. Use Next when available to
								check older history.
							</p>
						) : (
							<DataTable label="Workspace runs">
								<thead>
									<tr>
										<th scope="col">Job</th>
										<th scope="col">Run ID</th>
										<th scope="col">Status</th>
										<th scope="col">Started</th>
										<th scope="col">Duration</th>
									</tr>
								</thead>
								<tbody>
									{data.runs.map((run) => (
										<tr key={`${run.job_id}:${run.run_id}`}>
											<td>
												<Link
													href={`/jobs/${encodeURIComponent(run.job_id)}`}
													aria-label={run.job_id}
													className="record break-words"
												>
													<RecordName id={run.job_id} />
												</Link>
											</td>
											<td className="text-muted">{run.run_id}</td>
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
							className="btn"
							disabled={offset === 0 || runs.isFetching}
							onClick={() => setOffset(Math.max(0, offset - 20))}
						>
							Previous
						</button>
						<span>History window {Math.floor(offset / 20) + 1}</span>
						<button
							type="button"
							className="btn"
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
