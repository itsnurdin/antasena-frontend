"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { LoadError } from "@/components/ui/load-error";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { isNotFound } from "@/lib/access-error";
import { formatDuration } from "@/lib/format";
import type { JobRun } from "@/lib/types";
import { HeatCells } from "./heat-map";
import { isCutOff, jobRunsQuery, RUN_LIMIT, runsProblem } from "./run-data";
import { dayOf, HEAT_DAYS, heatCells, heatSummary } from "./run-days";
import { RunStatus, Timestamp } from "./run-status";

/** Runs listed at first; the rest is one click away. */
const SHOWN = 20;

function RunRow({ run }: { run: JobRun }) {
	return (
		<tr>
			<td>
				<RunStatus state={run.state} />
			</td>
			<td className="muted whitespace-nowrap tabular-nums">
				<Timestamp value={run.started_at} empty="Not started" />
			</td>
			<td className="muted whitespace-nowrap tabular-nums">
				<Timestamp value={run.ended_at} />
			</td>
			<td className="muted whitespace-nowrap tabular-nums">
				{formatDuration(run.started_at, run.ended_at) ?? "—"}
			</td>
			<td className="muted">{run.run_type ?? "—"}</td>
			<td className="muted whitespace-nowrap">{run.run_id}</td>
		</tr>
	);
}

function RunTable({ runs, cutOff }: { runs: JobRun[]; cutOff: boolean }) {
	const [all, setAll] = useState(false);
	return (
		<>
			<ScrollArea label="Job runs, scrollable" className="rounded-md border border-line">
				<table aria-label="Job runs">
					<thead>
						<tr>
							<th scope="col">Status</th>
							<th scope="col">Started</th>
							<th scope="col">Ended</th>
							<th scope="col">Duration</th>
							<th scope="col">Type</th>
							<th scope="col">Run ID</th>
						</tr>
					</thead>
					<tbody>
						{(all ? runs : runs.slice(0, SHOWN)).map((run) => (
							<RunRow key={run.run_id} run={run} />
						))}
					</tbody>
				</table>
			</ScrollArea>
			{!all && runs.length > SHOWN ? (
				<button type="button" className="btn sm mt-2" onClick={() => setAll(true)}>
					Show all {runs.length} runs that were read
				</button>
			) : null}
			{cutOff ? (
				<p className="muted mt-2">
					The newest {RUN_LIMIT} runs. Airflow may hold older ones.
				</p>
			) : null}
		</>
	);
}

/** What Airflow reported for one job: a cell per day, then the runs themselves. */
export function JobRuns({ jobId }: { jobId: string }) {
	const { data, isPending, isFetching, isError, error, refetch } = useQuery(jobRunsQuery(jobId));
	const today = dayOf(new Date());
	const cells = data ? heatCells(data.runs, today, isCutOff(data)) : [];
	return (
		<>
			{isPending ? (
				<LoadingSkeleton label="Loading Airflow runs..." />
			) : isError && isNotFound(error) ? (
				<p className="muted">{runsProblem(error)}</p>
			) : isError ? (
				<LoadError
					inPanel
					title="Execution history unavailable"
					subject="run history"
					error={error}
					message={runsProblem(error)}
					retryName="Retry run history"
					onRetry={() => void refetch()}
				/>
			) : (
				<div
					className="heat"
					style={{ gridTemplateColumns: `repeat(${HEAT_DAYS}, 1fr)` }}
					role="img"
					aria-label={`Runs of the last ${HEAT_DAYS} days: ${heatSummary(cells)}`}
				>
					<HeatCells cells={cells} />
				</div>
			)}
			{data ? (
				<p className="muted mt-2">
					{HEAT_DAYS} days to {today}. Green success, red failed, dashed no run found
					{cells.some((cell) => cell.tone === "r") ? ", blue any other state" : ""}.
				</p>
			) : null}
			<div className="mt-4 mb-2 flex items-center justify-between gap-3">
				<h3>Execution history</h3>
				<button
					type="button"
					onClick={() => void refetch()}
					disabled={isFetching}
					className="btn sm"
				>
					Refresh history
				</button>
			</div>
			{data?.runs.length === 0 ? (
				<p className="muted">No execution history is available for this DAG.</p>
			) : data ? (
				<RunTable runs={data.runs} cutOff={isCutOff(data)} />
			) : null}
		</>
	);
}
