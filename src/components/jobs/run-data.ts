import { queryOptions } from "@tanstack/react-query";
import { accessDeniedMessage, isNotFound } from "@/lib/access-error";
import { airflowProblem } from "@/lib/airflow-error";
import { ApiError, jobsApi } from "@/lib/api";
import type { JobRunsResponse } from "@/lib/types";

/** The most the server gives for one job in one answer. */
export const RUN_LIMIT = 100;

/** The runs of one job, shared by its run history, the heat map and the preview of a replay. */
export const jobRunsQuery = (jobId: string) =>
	queryOptions({
		queryKey: ["job-runs", jobId],
		queryFn: () => jobsApi.runs(jobId, RUN_LIMIT),
		staleTime: 60_000,
		retry: false,
	});

/** Older runs may exist than the ones in this answer. */
export const isCutOff = (data: JobRunsResponse) => data.runs.length >= RUN_LIMIT;

/** Why the runs of one job are missing, in words for the reader. */
export function runsProblem(error: unknown): string {
	if (isNotFound(error) && !(error instanceof ApiError && /not enabled/i.test(error.message)))
		return "No matching Airflow DAG was found for this Morax job.";
	return historyProblem(error);
}

/** The same for the history over all jobs, where a 404 can only mean that it is switched off. */
export function historyProblem(error: unknown): string {
	if (isNotFound(error)) return "Run history is disabled by the operator.";
	return (
		accessDeniedMessage(error, "run history") ??
		airflowProblem(error) ??
		"Run history could not be read."
	);
}
