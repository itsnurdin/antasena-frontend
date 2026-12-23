"use client";

import { useQuery } from "@tanstack/react-query";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { ApiError, jobsApi } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import type { JobRun } from "@/lib/types";
import { RunStatus, Timestamp } from "./run-status";

function RunRow({ run }: { run: JobRun }) {
	return (
		<tr>
			<td className="break-all font-mono text-xs">{run.run_id}</td>
			<td>
				<RunStatus state={run.state} />
			</td>
			<td className="text-muted">{run.run_type ?? "—"}</td>
			<td className="whitespace-nowrap text-muted tabular-nums">
				<Timestamp value={run.started_at} />
			</td>
			<td className="whitespace-nowrap text-muted tabular-nums">
				<Timestamp value={run.ended_at} />
			</td>
			<td className="whitespace-nowrap text-muted tabular-nums">
				{formatDuration(run.started_at, run.ended_at) ?? "—"}
			</td>
		</tr>
	);
}

export function JobRuns({ jobId }: { jobId: string }) {
	const { data, isPending, isError, error, refetch } = useQuery({
		queryKey: ["job-runs", jobId],
		queryFn: () => jobsApi.runs(jobId),
		retry: false,
	});

	return (
		<section id="execution-history" className="rounded-lg border border-line bg-surface p-5">
			<div className="mb-4 flex items-center justify-between gap-3">
				<h2 className="text-lg font-semibold text-ink">Execution history</h2>
				<button
					type="button"
					onClick={() => void refetch()}
					disabled={isPending}
					className="rounded-md border border-line px-3 py-1.5 text-sm text-ink disabled:opacity-50"
				>
					Refresh
				</button>
			</div>

			{isPending ? (
				<LoadingSkeleton label="Loading Airflow runs..." />
			) : isError ? (
				<output className="block text-sm text-muted">
					{error instanceof ApiError && error.status === 404
						? "No matching Airflow DAG was found for this Morax job."
						: error instanceof ApiError && error.status === 503
							? "Airflow execution history is currently unavailable."
							: "Unable to retrieve Airflow execution history."}
				</output>
			) : !data || data.runs.length === 0 ? (
				<p className="text-sm text-muted">
					No execution history is available for this DAG.
				</p>
			) : (
				<div className="overflow-x-auto rounded-md border border-line">
					<table aria-label="Job runs" className="metadata-table">
						<thead>
							<tr>
								<th scope="col">Run ID</th>
								<th scope="col">Status</th>
								<th scope="col">Type</th>
								<th scope="col">Started</th>
								<th scope="col">Ended</th>
								<th scope="col">Duration</th>
							</tr>
						</thead>
						<tbody>
							{data.runs.map((run) => (
								<RunRow key={run.run_id} run={run} />
							))}
						</tbody>
					</table>
				</div>
			)}
		</section>
	);
}
