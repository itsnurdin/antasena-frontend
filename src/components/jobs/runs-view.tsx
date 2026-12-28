"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRef } from "react";
import { PageHead } from "@/components/portal/page-head";
import { Breakable } from "@/components/ui/breakable";
import { LoadError } from "@/components/ui/load-error";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { runsApi } from "@/lib/api";
import { formatDuration } from "@/lib/format";
import { useListPlace } from "@/lib/list-place";
import { useNamespace } from "@/lib/namespace";
import { jobsQuery } from "@/lib/queries";
import { useShowExamples } from "@/lib/show-examples";
import type { JobSummary, WorkspaceRunsResponse } from "@/lib/types";
import { useUrlFilters } from "@/lib/use-url-filters";
import { HeatMap } from "./heat-map";
import { inNamespace } from "./job-list";
import { useLatestRuns } from "./latest-runs";
import { LatestRequests, ReplayForm } from "./replay-panel";
import { historyProblem } from "./run-data";
import { RunStatus, Timestamp } from "./run-status";

const PAGE = 20;

export function RunsHeader({ count }: { count?: Parameters<typeof PageHead>[0]["count"] }) {
	return (
		<PageHead title="Runs" count={count}>
			See run health, and count what running a date range again would start. Starting runs is
			not connected to this page yet.
		</PageHead>
	);
}

function RunRow({ run }: { run: WorkspaceRunsResponse["runs"][number] }) {
	return (
		<tr>
			<td>
				<Link
					href={`/jobs/${encodeURIComponent(run.job_id)}`}
					aria-label={run.job_id}
					className="link"
				>
					<Breakable text={run.job_id} />
				</Link>
			</td>
			<td className="muted break-all">{run.run_id}</td>
			<td>
				<RunStatus state={run.state} />
			</td>
			<td className="whitespace-nowrap tabular-nums">
				<Timestamp value={run.started_at} empty="Not started" />
			</td>
			<td className="muted whitespace-nowrap tabular-nums">
				{formatDuration(run.started_at, run.ended_at) ?? "—"}
			</td>
		</tr>
	);
}

function RunTable({ runs }: { runs: WorkspaceRunsResponse["runs"] }) {
	const box = useRef<HTMLDivElement>(null);
	useListPlace(box, "Workspace runs");
	return (
		<div className="tw" ref={box}>
			<table aria-label="Workspace runs">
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
					{runs.map((run) => (
						<RunRow key={`${run.job_id}:${run.run_id}`} run={run} />
					))}
				</tbody>
			</table>
		</div>
	);
}

/** Every run the reader may see, newest first, page by page. */
function RunHistory() {
	// In the address, so returning from a job shows the same window.
	const { get, set } = useUrlFilters();
	const asked = Number(get("offset"));
	const offset = Number.isSafeInteger(asked) && asked > 0 ? asked : 0;
	const setOffset = (value: number) => set({ offset: value ? String(value) : "" });
	const { data, isPending, isFetching, isError, error, refetch } = useQuery({
		queryKey: ["workspace-runs", offset],
		queryFn: () => runsApi.list(offset),
		retry: false,
	});
	return (
		<section className="panel">
			<header>
				<h3 aria-level={2}>Run history</h3>
				<span className="muted">all namespaces you can read, newest first</span>
				<button
					type="button"
					disabled={isFetching}
					onClick={() => void refetch()}
					className="btn sm"
				>
					Refresh history
				</button>
			</header>
			{isPending ? (
				<div className="pb">
					<LoadingSkeleton label="Loading run history…" />
				</div>
			) : isError ? (
				<div className="pb">
					<LoadError
						inPanel
						title="Run history unavailable"
						subject="run history"
						error={error}
						message={historyProblem(error)}
						retryName="Retry run history"
						onRetry={() => void refetch()}
					/>
				</div>
			) : data.runs.length === 0 ? (
				<p className="pb muted">
					No visible runs in this history window. Use Next when available to check older
					history.
				</p>
			) : (
				<RunTable runs={data.runs} />
			)}
			{/* A failed first page has nothing to page through. */}
			{isError && offset === 0 ? null : (
				<div className="pb">
					<nav aria-label="Run history pages" className="flex items-center gap-3">
						<button
							type="button"
							className="btn sm"
							disabled={offset === 0 || isFetching}
							onClick={() => setOffset(Math.max(0, offset - PAGE))}
						>
							Previous
						</button>
						<span>History window {Math.floor(offset / PAGE) + 1}</span>
						<button
							type="button"
							className="btn sm"
							disabled={isFetching || isError || data?.next_offset == null}
							onClick={() => {
								if (data?.next_offset != null) setOffset(data.next_offset);
							}}
						>
							Next
						</button>
					</nav>
					<p className="muted mt-2 text-[13px]">
						{data?.truncated
							? "History browsing limit reached. Open a job for its execution history. "
							: ""}
						Some windows may contain no visible jobs. New runs can shift history between
						refreshes.
					</p>
				</div>
			)}
		</section>
	);
}

/** A namespace without jobs: the page of the design, and a way to one that has some. */
function NoJobs({ namespace, jobs }: { namespace: string | null; jobs: JobSummary[] }) {
	const { all, choose } = useNamespace();
	const other = all.find((name) => jobs.some((job) => job.namespace === name));
	return (
		<section className="panel">
			<div className="empty">
				<h2>No data yet</h2>
				<p>
					{namespace
						? `There is no job in the ${namespace} namespace that you can see.`
						: "There is no job that you can see."}
				</p>
				{other ? (
					<div>
						<button type="button" className="btn" onClick={() => choose(other)}>
							View {other}
						</button>
					</div>
				) : null}
			</div>
		</section>
	);
}

export function RunsView() {
	const preset = useUrlFilters().get("job");
	const { current, all } = useNamespace();
	const [examples] = useShowExamples();
	const query = useQuery(jobsQuery(examples));
	const latest = useLatestRuns();
	const jobs = inNamespace(query.data ?? [], current, all, examples);
	// The job this page was opened for can be chosen even when it is in another namespace.
	const opened = query.data?.find((job) => job.id === preset);
	const choices = opened && !jobs.includes(opened) ? [opened, ...jobs] : jobs;
	const failures = latest.failures(jobs.map((job) => job.id));
	return (
		<>
			<RunsHeader
				count={
					!query.isSuccess || !jobs.length
						? undefined
						: failures?.count
							? {
									n: `${failures.complete ? "" : "At least "}${failures.count}`,
									label: "last run failed",
									tone: "bad",
								}
							: {
									n: jobs.length,
									// Without their runs, nothing here watches them.
									label: `${jobs.length === 1 ? "job" : "jobs"}${latest.problem ? "" : " monitored"}`,
								}
				}
			/>
			{query.isPending ? (
				<section className="panel">
					<div className="pb">
						<LoadingSkeleton label="Loading Morax jobs..." />
					</div>
				</section>
			) : query.isError ? (
				<section className="panel">
					<div className="pb">
						<LoadError
							inPanel
							title="Unable to load jobs"
							subject="Morax jobs"
							error={query.error}
							retryName="Retry jobs"
							onRetry={() => void query.refetch()}
						/>
					</div>
				</section>
			) : choices.length ? (
				<>
					<HeatMap jobs={jobs.length ? jobs : choices} />
					<div className="grid2">
						<ReplayForm jobs={choices} preset={preset} />
						<LatestRequests namespace={current} />
					</div>
				</>
			) : (
				<NoJobs namespace={current} jobs={query.data} />
			)}
			<RunHistory />
		</>
	);
}
