import { latestRuns, useRecentRuns } from "@/components/workspace/recent-runs";
import { isNotFound } from "@/lib/access-error";
import { historyProblem } from "./run-data";

/**
 * How each job last ran, from the newest runs Airflow lists over all jobs. A job that is not among
 * them has no known state: it may simply not have run lately.
 */
export function useLatestRuns() {
	const { data, isPending, isError, error, refetch } = useRecentRuns();
	const states = new Map(data ? latestRuns(data.runs).map((run) => [run.job_id, run.state]) : []);
	const whole = data ? data.next_offset === null && !data.truncated : false;
	return {
		isPending,
		isError,
		/** The whole history was read. Airflow may have removed older runs from it. */
		whole,
		stateOf: (jobId: string): string | undefined => states.get(jobId),
		/** Failures among these jobs, and whether every one of them is accounted for. */
		failures(ids: string[]): { count: number; complete: boolean } | null {
			if (!data) return null;
			return {
				count: ids.filter((id) => states.get(id) === "failed").length,
				complete: whole || ids.every((id) => states.has(id)),
			};
		},
		problem: isError ? historyProblem(error) : null,
		retry: isError && !isNotFound(error) ? () => void refetch() : null,
	};
}
