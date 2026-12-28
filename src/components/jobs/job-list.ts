import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { describeCron } from "@/lib/cron";
import { useNamespace } from "@/lib/namespace";
import { jobsQuery } from "@/lib/queries";
import { useShowExamples } from "@/lib/show-examples";
import { parseSort, type SortColumns, sortRows } from "@/lib/sort";
import type { JobSummary } from "@/lib/types";
import { useUrlFilters } from "@/lib/use-url-filters";

/** `?namespace=` for every namespace at once. Without it the list follows the chosen namespace. */
export const EVERY_NAMESPACE = "*";

export const JOB_SORTS: SortColumns<JobSummary> = {
	id: (job) => job.id,
	tier: (job) => job.tier,
	namespace: (job) => job.namespace,
	task: (job) => job.task,
	output: (job) => job.output,
};

const NO_JOBS: JobSummary[] = [];

/**
 * Jobs of the namespace the reader works in. An example can live in a namespace nobody can choose,
 * so once examples are asked for those are listed too.
 */
export function inNamespace(
	jobs: JobSummary[],
	current: string | null,
	choosable: string[],
	examples: boolean,
): JobSummary[] {
	if (!current) return jobs;
	return jobs.filter(
		(job) => job.namespace === current || (examples && !choosable.includes(job.namespace)),
	);
}

/** The job list as the address and the chosen namespace describe it. */
export function useJobList() {
	const { get } = useUrlFilters();
	const { current, all } = useNamespace();
	const [stored] = useShowExamples();
	// A link that states it wins; otherwise the reader's own choice applies.
	const examples = get("examples") === "true" || stored;
	const query = useQuery(jobsQuery(examples));
	const jobs = query.data ?? NO_JOBS;
	const asked = get("namespace");
	const task = get("task");
	const search = get("q");
	const sort = get("sort");
	/** The one namespace shown, or null for all of them. */
	const namespace = asked === EVERY_NAMESPACE ? null : asked || current;

	const scoped = useMemo(
		() =>
			asked && asked !== EVERY_NAMESPACE
				? jobs.filter((job) => job.namespace === asked)
				: inNamespace(jobs, namespace, all, examples),
		[jobs, asked, namespace, all, examples],
	);
	const rows = useMemo(() => {
		const words = search.trim().toLowerCase();
		const found = scoped.filter(
			(job) =>
				(!task || job.task === task) &&
				(!words ||
					[
						job.id,
						job.namespace,
						job.owner,
						job.task,
						job.output ?? "",
						job.interval ?? "manual",
						describeCron(job.interval) ?? "",
					].some((value) => value.toLowerCase().includes(words))),
		);
		return sortRows(found, parseSort(sort, JOB_SORTS), JOB_SORTS);
	}, [scoped, task, search, sort]);

	return { query, jobs, scoped, rows, namespace, current, examples };
}
