"use client";

import { useQuery } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { LoadError } from "@/components/ui/load-error";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { isNotFound } from "@/lib/access-error";
import { airflowProblem } from "@/lib/airflow-error";
import { jobsApi } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import type { JobRun } from "@/lib/types";
import { RunStatus, Timestamp } from "./run-status";

function RunRow({ run }: { run: JobRun }) {
	return (
		<tr>
			<td className="break-all">{run.run_id}</td>
			<td>
				<RunStatus state={run.state} />
			</td>
			<td className="text-muted">{run.run_type ?? "—"}</td>
			<td className="whitespace-nowrap text-muted tabular-nums">
				<Timestamp value={run.started_at} empty="Not started" />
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
		<section id="execution-history" className="card p-5">
			<div className="mb-4 flex items-center justify-between gap-3">
				<h2>Execution history</h2>
				<button
					type="button"
					onClick={() => void refetch()}
					disabled={isPending}
					className="btn"
				>
					<RefreshCw size={15} aria-hidden="true" />
					Refresh history
				</button>
			</div>

			{isPending ? (
				<LoadingSkeleton label="Loading Airflow runs..." />
			) : isError && isNotFound(error) ? (
				<p className="text-sm text-muted">
					No matching Airflow DAG was found for this Morax job.
				</p>
			) : isError ? (
				<LoadError
					inPanel
					title="Execution history unavailable"
					subject="run history"
					error={error}
					message={
						airflowProblem(error) ?? "Airflow execution history could not be read."
					}
					onRetry={() => void refetch()}
				/>
			) : !data || data.runs.length === 0 ? (
				<p className="text-sm text-muted">
					No execution history is available for this DAG.
				</p>
			) : (
				<ScrollArea label="Job runs, scrollable" className="rounded-md border border-line">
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
				</ScrollArea>
			)}
		</section>
	);
}
