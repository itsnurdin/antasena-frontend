import { useQuery } from "@tanstack/react-query";
import { runsApi } from "@/lib/api";
import type { WorkspaceRunsResponse } from "@/lib/types";

/** Many jobs start in the same hour, so a short window could miss a failure among them. */
export const RUN_WINDOW = 100;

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
		queryFn: () => runsApi.list(0, RUN_WINDOW),
		staleTime: 60_000,
		retry: false,
	});
}
