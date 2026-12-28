"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { RunStatus, Timestamp } from "@/components/jobs/run-status";
import { LoadError } from "@/components/ui/load-error";
import { RecordName } from "@/components/ui/record-name";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { isNotFound } from "@/lib/access-error";
import { airflowProblem } from "@/lib/airflow-error";
import { runsApi } from "@/lib/api";
import { jobsQuery } from "@/lib/queries";
import { useShowExamples } from "@/lib/show-examples";
import type { WorkspaceRunsResponse } from "@/lib/types";

/** Many jobs start in the same hour, so a short window could miss a failure among them. */
const WINDOW = 100;
const SHOWN = 5;

type Run = WorkspaceRunsResponse["runs"][number];
const rank = (run: Run) => (run.state === "failed" ? 0 : run.state === "success" ? 2 : 1);

/**
 * The newest run of each job, failures first, then what is under way. Runs arrive newest first, so
 * a failure that was followed by a good run is no longer listed as one.
 */
export function latestRuns(runs: Run[]): Run[] {
	const latest = new Map<string, Run>();
	for (const run of runs) if (!latest.has(run.job_id)) latest.set(run.job_id, run);
	return [...latest.values()].sort((a, b) => rank(a) - rank(b));
}

export function useRecentRuns() {
	return useQuery({
		queryKey: ["recent-runs"],
		queryFn: () => runsApi.list(0, WINDOW),
		staleTime: 60_000,
		retry: false,
	});
}

/**
 * How many listed jobs failed in their latest run; undefined until both the runs and the job list
 * are known, so a guess is never shown.
 */
export function useFailedJobs(): number | undefined {
	const [examples] = useShowExamples();
	const runs = useRecentRuns();
	const jobs = useQuery(jobsQuery(examples));
	if (!runs.isSuccess || !jobs.isSuccess) return undefined;
	const known = new Set(jobs.data.map((job) => job.id));
	return latestRuns(runs.data.runs).filter(
		(run) => run.state === "failed" && (examples || known.has(run.job_id)),
	).length;
}

/**
 * How the jobs ran, in the words of Airflow and only for the window that was read. `known` holds
 * the listed job ids; a run of any other job is an example the reader chose not to see. It is
 * undefined when the job list could not be read, and then nothing is left out.
 */
export function RecentRuns({ known }: { known?: Set<string> }) {
	const { data, isPending, isError, error, refetch } = useRecentRuns();
	if (isPending) return <LoadingSkeleton label="Loading recent runs…" />;
	// Switched off is a setting, not a fault.
	if (isError && isNotFound(error))
		return <p className="text-muted">Run history is switched off by the operator.</p>;
	if (isError)
		return (
			<LoadError
				inPanel
				title="Recent runs unavailable"
				subject="recent runs"
				error={error}
				message={airflowProblem(error) ?? "Recent runs could not be read."}
				retryName="Retry recent runs"
				onRetry={() => void refetch()}
			/>
		);
	const all = latestRuns(data.runs);
	const rows = known ? all.filter((run) => known.has(run.job_id)) : all;
	const examples = all.length - rows.length;
	const failed = rows.filter((run) => run.state === "failed").length;
	const more = rows.length - SHOWN;
	return (
		<div className="space-y-2">
			{rows.length ? (
				<>
					<p className={failed ? "font-medium text-bad" : "text-muted"}>
						{failed
							? `${failed} ${failed === 1 ? "job" : "jobs"} failed in the latest run`
							: "No job failed in its latest run"}
					</p>
					<ul>
						{rows.slice(0, SHOWN).map((run) => (
							<li key={run.job_id}>
								<Link
									href={`/jobs/${encodeURIComponent(run.job_id)}`}
									className="-mx-2 flex items-start justify-between gap-3 rounded-sm px-2 py-1.5 hover:bg-accent-soft"
								>
									<span className="min-w-0">
										<span className="block truncate" title={run.job_id}>
											<RecordName id={run.job_id} />
										</span>
										<span className="block text-xs text-muted tabular-nums">
											<Timestamp value={run.started_at} empty="Not started" />
										</span>
									</span>
									<RunStatus state={run.state} />
								</Link>
							</li>
						))}
					</ul>
				</>
			) : (
				<p className="text-muted">No runs of these jobs were found.</p>
			)}
			<p className="text-xs text-muted">
				{more > 0 ? `${more} more ${more === 1 ? "job" : "jobs"} ran. ` : ""}
				{examples
					? `${examples} example ${examples === 1 ? "job" : "jobs"} left out. `
					: ""}
				{data.next_offset === null && !data.truncated
					? "From the whole Airflow history."
					: `From the newest ${WINDOW} runs in Airflow.`}
			</p>
		</div>
	);
}
