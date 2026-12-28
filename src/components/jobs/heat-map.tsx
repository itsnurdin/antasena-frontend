"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Fragment, useState } from "react";
import { Tag } from "@/components/portal/tag";
import type { JobSummary } from "@/lib/types";
import { isCutOff, jobRunsQuery, runsProblem } from "./run-data";
import { dayOf, HEAT_DAYS, type HeatCell, heatCells, heatSummary } from "./run-days";

/** Jobs drawn at first. Each one is a request to Airflow, so more only come when asked for. */
const ROWS = 6;

export function HeatCells({ cells }: { cells: HeatCell[] }) {
	return cells.map((cell) => (
		<div key={cell.day} className={`cell ${cell.tone}`} title={cell.title} />
	));
}

function HeatRow({ job, today }: { job: JobSummary; today: string }) {
	const { data, isPending, error } = useQuery(jobRunsQuery(job.id));
	const cells = data ? heatCells(data.runs, today, isCutOff(data)) : null;
	const words = cells ? heatSummary(cells) : isPending ? "loading" : runsProblem(error);
	return (
		<Fragment>
			<Link
				href={`/jobs/${encodeURIComponent(job.id)}?tab=runs`}
				className="rowl hover:text-accent"
				title={job.id}
				aria-label={`${job.id}: ${words}`}
			>
				{job.id.slice(job.id.indexOf(".") + 1)}
			</Link>
			{cells ? (
				<HeatCells cells={cells} />
			) : (
				<div
					className="muted h-4 truncate text-xs leading-4"
					style={{ gridColumn: "2 / -1" }}
				>
					{isPending ? "Loading…" : words}
				</div>
			)}
		</Fragment>
	);
}

/** Every run that Airflow reported for these jobs in the last 28 days, one cell per day. */
export function HeatMap({ jobs }: { jobs: JobSummary[] }) {
	const [rows, setRows] = useState(ROWS);
	const today = dayOf(new Date());
	const shown = jobs.slice(0, rows);
	return (
		<section className="panel">
			<header>
				<h3 aria-level={2}>Health over {HEAT_DAYS} days</h3>
				<span className="muted">
					to {today} <Tag tone="ok">success</Tag> <Tag tone="bad">failed</Tag>{" "}
					<Tag>no run found</Tag>
				</span>
			</header>
			<div className="pb">
				<div
					className="heat"
					style={{ gridTemplateColumns: `150px repeat(${HEAT_DAYS}, 1fr)` }}
				>
					{shown.map((job) => (
						<HeatRow key={job.id} job={job} today={today} />
					))}
				</div>
				{jobs.length > shown.length ? (
					<div className="mt-3 flex items-center gap-3">
						<button
							type="button"
							className="btn sm"
							onClick={() => setRows(rows + ROWS)}
						>
							Show more jobs
						</button>
						<span className="muted">
							{shown.length} of {jobs.length} jobs
						</span>
					</div>
				) : null}
			</div>
		</section>
	);
}
