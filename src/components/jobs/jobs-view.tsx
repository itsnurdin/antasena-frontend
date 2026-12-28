"use client";

import { useQuery } from "@tanstack/react-query";
import { BriefcaseBusiness } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { TierTag } from "@/components/catalog/badges";
import { DatasetLink } from "@/components/catalog/dataset-link";
import { DataTable, SortableTh } from "@/components/ui/data-table";
import { ExamplesToggle, FilterSelect, SearchBox } from "@/components/ui/filters";
import { LoadError } from "@/components/ui/load-error";
import { PageTitle } from "@/components/ui/page-title";
import { RecordName } from "@/components/ui/record-name";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { describeCron } from "@/lib/cron";
import { jobsQuery } from "@/lib/queries";
import { useShowExamples } from "@/lib/show-examples";
import { parseSort, type SortColumns, sortRows } from "@/lib/sort";
import type { JobSummary } from "@/lib/types";
import { useUrlFilters, useUrlSearch } from "@/lib/use-url-filters";
import { Schedule } from "./schedule";

const SORT_COLUMNS: SortColumns<JobSummary> = {
	id: (job) => job.id,
	tier: (job) => job.tier,
	namespace: (job) => job.namespace,
	task: (job) => job.task,
	output: (job) => job.output,
};

export function JobsHeader({ count }: { count?: string }) {
	return (
		<PageTitle title="Jobs" count={count}>
			<p>
				Job definitions from Morax. Open a job to inspect available Airflow execution
				history.
			</p>
		</PageTitle>
	);
}

export function JobsView() {
	const { get, set } = useUrlFilters();
	const [search, setSearch] = useUrlSearch();
	const namespace = get("namespace");
	const [storedExample, setStoredExample] = useShowExamples();
	// A link that states it wins; otherwise the reader's own choice applies.
	const includeExample = get("examples") === "true" || storedExample;

	const { data, isPending, isError, error, refetch } = useQuery(jobsQuery(includeExample));
	const task = get("task");
	const sort = parseSort(get("sort"), SORT_COLUMNS);
	const setSort = (value: string) => set({ sort: value });

	const namespaces = useMemo(
		() =>
			// The chosen one stays listed, even when no job has it.
			[...new Set([...(data ?? []).map((job) => job.namespace), namespace])]
				.filter(Boolean)
				.sort(),
		[data, namespace],
	);

	const tasks = useMemo(
		() => [...new Set([...(data ?? []).map((job) => job.task), task])].filter(Boolean).sort(),
		[data, task],
	);

	const filtered = useMemo(() => {
		const query = search.trim().toLowerCase();
		return (data ?? []).filter((job) => {
			if (namespace && job.namespace !== namespace) return false;
			if (task && job.task !== task) return false;
			if (!query) return true;
			return [
				job.id,
				job.namespace,
				job.owner,
				job.task,
				job.output ?? "",
				job.interval ?? "manual",
				describeCron(job.interval) ?? "",
			].some((value) => value.toLowerCase().includes(query));
		});
	}, [data, namespace, task, search]);
	const rows = sortRows(filtered, sort, SORT_COLUMNS);

	return (
		<div className="flex flex-col gap-4">
			<JobsHeader count={data && !isError ? `${data.length} jobs` : undefined} />

			<div className="flex flex-wrap items-center gap-3">
				<SearchBox
					label="Search jobs"
					placeholder="Search jobs, tasks, schedules or owners…"
					value={search}
					onChange={setSearch}
				/>
				<FilterSelect
					label="Filter namespace"
					all="All namespaces"
					value={namespace}
					options={namespaces}
					onChange={(value) => set({ namespace: value })}
				/>
				<FilterSelect
					label="Filter task"
					all="All tasks"
					value={task}
					options={tasks}
					onChange={(value) => set({ task: value })}
				/>
				<ExamplesToggle
					checked={includeExample}
					onChange={(checked) => {
						setStoredExample(checked);
						set({ examples: checked ? "true" : "", namespace: "", task: "" });
					}}
				/>
			</div>

			{isPending ? (
				<LoadingSkeleton label="Loading Morax jobs..." />
			) : isError ? (
				<LoadError
					title="Unable to load jobs"
					subject="Morax jobs"
					error={error}
					onRetry={() => void refetch()}
				/>
			) : filtered.length === 0 ? (
				<div className="card p-8 text-center">
					<BriefcaseBusiness className="mx-auto mb-3 text-muted" size={26} />
					<p className="font-medium text-ink">No jobs found</p>
					<p className="mt-1 text-sm text-muted">Try changing your search or filters.</p>
				</div>
			) : (
				<DataTable label="Jobs">
					<thead>
						<tr>
							<SortableTh column="id" sort={sort} onSort={setSort}>
								Job
							</SortableTh>
							<SortableTh column="tier" sort={sort} onSort={setSort}>
								Tier
							</SortableTh>
							<SortableTh column="namespace" sort={sort} onSort={setSort}>
								Namespace
							</SortableTh>
							<SortableTh column="task" sort={sort} onSort={setSort}>
								Task
							</SortableTh>
							<th scope="col">Schedule</th>
							<SortableTh column="output" sort={sort} onSort={setSort}>
								Output
							</SortableTh>
						</tr>
					</thead>
					<tbody>
						{rows.map((job) => (
							<tr key={job.id}>
								<td>
									<Link
										href={`/jobs/${encodeURIComponent(job.id)}`}
										aria-label={job.id}
										className="record break-words"
									>
										<RecordName id={job.id} />
									</Link>
									<div className="mt-0.5 text-xs text-muted">
										{job.owner || "No owner specified"}
									</div>
								</td>
								<td>
									{job.tier ? (
										<TierTag tier={job.tier} />
									) : (
										<span className="text-muted">—</span>
									)}
								</td>
								<td className="text-muted">{job.namespace}</td>
								<td className="whitespace-nowrap text-muted">{job.task || "—"}</td>
								<td className="whitespace-nowrap">
									<Schedule interval={job.interval} />
								</td>
								<td className="text-muted">
									{job.output ? <DatasetLink id={job.output} /> : "—"}
								</td>
							</tr>
						))}
					</tbody>
				</DataTable>
			)}

			{!isPending && !isError && (
				<p className="text-xs text-muted">
					Showing {filtered.length} of {data?.length ?? 0} Morax jobs
				</p>
			)}
		</div>
	);
}
