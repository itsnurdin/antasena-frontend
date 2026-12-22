"use client";

import { useQuery } from "@tanstack/react-query";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { ApiError, jobsApi } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";
import type { JobRun } from "@/lib/types";

function Timestamp({ value }: { value: string | null }) {
	if (!value) return "—";
	return (
		<time dateTime={value} title={value}>
			{formatTimestamp(value)}
		</time>
	);
}

function RunStatus({ state }: { state: string }) {
	const color =
		state === "success"
			? "text-accent"
			: state === "failed"
				? "text-bad"
				: state === "running"
					? "text-info"
					: "text-muted";

	return <span className={`font-medium capitalize ${color}`}>{state.replaceAll("_", " ")}</span>;
}

function RunRow({ run }: { run: JobRun }) {
	return (
		<tr className="border-b border-line last:border-0">
			<td className="break-all px-3 py-3 font-mono text-xs text-ink">{run.run_id}</td>
			<td className="px-3 py-3">
				<RunStatus state={run.state} />
			</td>
			<td className="px-3 py-3 text-muted">{run.run_type ?? "—"}</td>
			<td className="whitespace-nowrap px-3 py-3 text-muted tabular-nums">
				<Timestamp value={run.started_at} />
			</td>
			<td className="whitespace-nowrap px-3 py-3 text-muted tabular-nums">
				<Timestamp value={run.ended_at} />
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
				<div className="overflow-x-auto">
					<table className="w-full text-left text-sm">
						<thead className="text-muted">
							<tr className="border-b border-line">
								<th className="px-3 py-2 font-medium">Run ID</th>
								<th className="px-3 py-2 font-medium">Status</th>
								<th className="px-3 py-2 font-medium">Type</th>
								<th className="px-3 py-2 font-medium">Started</th>
								<th className="px-3 py-2 font-medium">Ended</th>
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
