"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { SampleTag, Tag } from "@/components/portal/tag";
import { sampleOnly, toast } from "@/components/portal/toast";
import { SAMPLE_REQUESTS } from "@/lib/sample/jobs";
import type { JobSummary } from "@/lib/types";
import { plannedRuns } from "./planned-runs";
import { isCutOff, jobRunsQuery, runsProblem } from "./run-data";
import { addDays, covers, dayOf, failedRuns } from "./run-days";
import { scheduleText } from "./schedule";

const MAX_DAYS = 92;

interface Range {
	job: string;
	from: string;
	to: string;
}
type Scope = "all" | "failed";

/** What is wrong with the range, before anything is counted. */
function rangeProblem({ job, from, to }: Range, today: string): string | null {
	if (!job) return "Select a job first.";
	if (!from || !to) return "Fill in both dates.";
	if (from > to) return "The start date is after the end date. Swap the two.";
	if (to > today) return `The range goes past today (${today}).`;
	if (addDays(from, MAX_DAYS - 1) < to) return `At most ${MAX_DAYS} days per request.`;
	return null;
}

function Problem({ children }: { children: string }) {
	return (
		<p className="note bad mt-3" role="alert">
			{children}
		</p>
	);
}

function DryRun({
	job,
	range,
	scope,
	onDone,
}: {
	job: JobSummary;
	range: Range;
	scope: Scope;
	onDone: () => void;
}) {
	const [typed, setTyped] = useState("");
	const runs = useQuery({ ...jobRunsQuery(job.id), enabled: scope === "failed" });
	let days: string[];
	let count: number;
	if (scope === "failed") {
		if (runs.isPending) return <p className="muted mt-3">Reading the run history…</p>;
		if (!runs.data)
			return <Problem>{`The failed runs are not known. ${runsProblem(runs.error)}`}</Problem>;
		if (!covers(runs.data.runs, range.from, isCutOff(runs.data)))
			return (
				<Problem>
					The failed runs of this range cannot be counted: only the newest 100 runs were
					read, and they start later. Choose a later start date.
				</Problem>
			);
		days = failedRuns(runs.data.runs, range.from, range.to);
		count = days.length;
	} else {
		if (!job.interval)
			return <Problem>This job has no schedule, so its runs cannot be counted.</Problem>;
		const planned = plannedRuns(job.interval, range.from, range.to);
		if (!planned)
			return (
				<Problem>{`The schedule ${job.interval} cannot be read here, so its runs cannot be counted.`}</Problem>
			);
		days = planned.map((entry) => entry.day);
		count = planned.reduce((sum, entry) => sum + entry.runs, 0);
	}
	const unique = [...new Set(days)];
	const listed =
		unique.slice(0, 4).join(", ") + (unique.length > 4 ? ` to ${unique.at(-1)}` : "");
	const unit = count === 1 ? "run" : "runs";
	const start = () => {
		const name = typed.trim();
		if (name !== job.id && name !== job.id.slice(job.id.indexOf(".") + 1))
			return toast("The job name does not match yet");
		sampleOnly(`Start ${count} ${unit} of ${job.id}`);
		onDone();
	};
	return (
		<>
			<div className="chk mt-3">
				<div>
					<span className={`dot ${count ? "warn" : "idle"}`} aria-hidden="true">
						{count ? "!" : "0"}
					</span>
					<div>
						<b>Preview (dry-run)</b>
						<div className="muted">
							{count
								? `${count} ${unit} for ${job.id} (${scope === "failed" ? "only failed ones" : "all runs"}), schedule ${scheduleText(job.interval)}: ${listed}.`
								: `No ${scope === "failed" ? "failed" : "scheduled"} runs for ${job.id} in this range.`}
							{scope === "all"
								? " Days are those of the schedule, whose timezone is not declared. Counted in this browser, without the start date of the job."
								: ""}
						</div>
					</div>
				</div>
				{count ? (
					<div>
						<span className="dot idle" aria-hidden="true">
							i
						</span>
						<div>
							<b>Sensors and dependencies</b>
							<div className="muted">Not checked by this preview.</div>
						</div>
					</div>
				) : null}
			</div>
			{count ? (
				<form
					className="mt-3 flex flex-wrap items-center gap-2"
					onSubmit={(event) => {
						event.preventDefault();
						start();
					}}
				>
					<input
						id="cfm"
						className="min-w-[200px] flex-1 border border-line bg-surface"
						placeholder="Type the job name to confirm"
						aria-label="Confirm the job name"
						autoComplete="off"
						value={typed}
						onChange={(event) => setTyped(event.target.value)}
					/>
					<button type="submit" className="btn pri">
						Start {count} {unit}
					</button>
				</form>
			) : null}
		</>
	);
}

/** Works out what a replay or backfill would run. Nothing is sent: starting runs is not connected. */
export function ReplayForm({ jobs, preset }: { jobs: JobSummary[]; preset: string }) {
	const today = dayOf(new Date());
	const [chosen, setChosen] = useState("");
	const [from, setFrom] = useState(() => addDays(today, -6));
	const [to, setTo] = useState(today);
	const [scope, setScope] = useState<Scope>("all");
	const [asked, setAsked] = useState<Range | null>(null);
	const listed = (id: string) => jobs.some((job) => job.id === id);
	const jobId = [chosen, preset].find(listed) ?? jobs[0]?.id ?? "";
	const askedJob = jobs.find((job) => job.id === asked?.job);
	const problem = asked ? rangeProblem(asked, today) : null;
	return (
		<section className="panel">
			<header>
				<h3 aria-level={2}>Replay or backfill</h3>
			</header>
			<div className="pb">
				<div className="form">
					<div className="field full">
						<label htmlFor="rj">Job</label>
						<select
							id="rj"
							value={jobId}
							onChange={(event) => setChosen(event.target.value)}
						>
							{jobs.length ? null : <option value="">(none)</option>}
							{jobs.map((job) => (
								<option key={job.id} value={job.id}>
									{job.id} · {scheduleText(job.interval)}
								</option>
							))}
						</select>
					</div>
					<div className="field">
						<label htmlFor="rf">From</label>
						<input
							id="rf"
							type="date"
							max={today}
							value={from}
							onChange={(event) => setFrom(event.target.value)}
						/>
					</div>
					<div className="field">
						<label htmlFor="rt">To</label>
						<input
							id="rt"
							type="date"
							max={today}
							value={to}
							onChange={(event) => setTo(event.target.value)}
						/>
					</div>
					{/* biome-ignore lint/a11y/useSemanticElements: a fieldset does not lay out as this grid cell. */}
					<div className="field full" role="group" aria-labelledby="rs">
						{/* biome-ignore lint/a11y/noLabelWithoutControl: names the two buttons through aria-labelledby. */}
						<label id="rs">Scope</label>
						<div className="chips">
							{(
								[
									["all", "All runs in the range"],
									["failed", "Only failed runs"],
								] as const
							).map(([id, label]) => (
								<button
									key={id}
									type="button"
									className="chip"
									aria-pressed={scope === id}
									onClick={() => {
										setScope(id);
										setAsked(null);
									}}
								>
									{label}
								</button>
							))}
						</div>
						<small>
							Starting runs is not connected yet: this form only counts them, and
							sends nothing.
						</small>
					</div>
				</div>
				<div className="mt-3">
					<button
						type="button"
						className="btn"
						onClick={() => setAsked({ job: jobId, from, to })}
					>
						Preview first
					</button>
				</div>
				{asked && problem ? <Problem>{problem}</Problem> : null}
				{asked && !problem && askedJob ? (
					<DryRun
						key={`${asked.job} ${asked.from} ${asked.to}`}
						job={askedJob}
						range={asked}
						scope={scope}
						onDone={() => setAsked(null)}
					/>
				) : null}
			</div>
		</section>
	);
}

/** The requests of the design. No service keeps requests that this page could read. */
export function LatestRequests({ namespace }: { namespace: string | null }) {
	const [cancelled, setCancelled] = useState<string[]>([]);
	const requests = SAMPLE_REQUESTS.filter((item) => !namespace || item.ns === namespace);
	return (
		<section className="panel">
			<header>
				<h3 aria-level={2}>Latest requests</h3>
				<SampleTag />
				<span className="muted">status is kept in the dvalin PostgreSQL, not in morax</span>
			</header>
			<div className="list">
				{requests.length ? null : (
					<div className="muted">No requests in this namespace yet.</div>
				)}
				{requests.map((item) => {
					const state = cancelled.includes(item.job) ? "cancelled" : item.state;
					const active = /^(running|queued)/.test(state);
					return (
						<div key={item.job}>
							<div className="grow">
								<b>{item.kind}</b> <span className="mono">{item.job}</span>
								<div className="muted">{item.range}</div>
							</div>
							<Tag tone={state === "done" ? "ok" : active ? "info" : "warn"}>
								{state}
							</Tag>
							<button
								type="button"
								className="btn sm"
								disabled={!active}
								aria-label={`Cancel the ${item.kind} of ${item.job}`}
								onClick={() => {
									setCancelled([...cancelled, item.job]);
									sampleOnly("Cancel request");
								}}
							>
								Cancel
							</button>
						</div>
					);
				})}
			</div>
		</section>
	);
}
