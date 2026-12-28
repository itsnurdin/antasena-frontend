"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Ico } from "@/components/portal/ico";
import { PageHead } from "@/components/portal/page-head";
import { Split } from "@/components/portal/split";
import { Tag } from "@/components/portal/tag";
import { Breakable } from "@/components/ui/breakable";
import { LoadError } from "@/components/ui/load-error";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { useListPlace } from "@/lib/list-place";
import { setShowExamples } from "@/lib/show-examples";
import type { JobSummary } from "@/lib/types";
import { useUrlFilters, useUrlSearch } from "@/lib/use-url-filters";
import { EVERY_NAMESPACE, useJobList } from "./job-list";
import { useLatestRuns } from "./latest-runs";
import { RunStatus } from "./run-status";
import { Schedule } from "./schedule";

export function JobsHeader({ count }: { count?: Parameters<typeof PageHead>[0]["count"] }) {
	return (
		<PageHead title="Jobs" count={count}>
			Job specs live in morax. Here you see the status, task graph and run history. To change
			one, open an MR.
		</PageHead>
	);
}

const SORT_LABELS = [
	["id", "Name, A to Z"],
	["-id", "Name, Z to A"],
	["tier", "Tier, A to Z"],
	["-tier", "Tier, Z to A"],
	["namespace", "Namespace, A to Z"],
	["-namespace", "Namespace, Z to A"],
	["task", "Task, A to Z"],
	["-task", "Task, Z to A"],
	["output", "Output, A to Z"],
	["-output", "Output, Z to A"],
];

const ICON_BUTTON =
	"grid size-6 flex-none cursor-pointer place-items-center rounded-sm text-muted hover:text-accent [&_svg]:size-4 [&_svg]:fill-none [&_svg]:stroke-current [&_svg]:stroke-[1.6]";

function FilterButton({ onOpen }: { onOpen: () => void }) {
	return (
		<button
			type="button"
			className={ICON_BUTTON}
			aria-label="Search and filter jobs"
			title="Search and filter jobs"
			onClick={onOpen}
		>
			<Ico name="find" />
		</button>
	);
}

/** Everything the list can be narrowed by. The design has no such row, so it opens on request. */
function JobFilters({
	jobs,
	examples,
	onUse,
	onClose,
}: {
	jobs: JobSummary[];
	examples: boolean;
	onUse: () => void;
	onClose: () => void;
}) {
	const { get, set } = useUrlFilters();
	const [search, setSearch] = useUrlSearch();
	const namespace = get("namespace");
	const task = get("task");
	const options = (pick: (job: JobSummary) => string, chosen: string) =>
		// The chosen one stays listed, even when no job has it.
		[...new Set([...jobs.map(pick), chosen])]
			.filter(Boolean)
			.sort();
	const namespaces = options(
		(job) => job.namespace,
		namespace === EVERY_NAMESPACE ? "" : namespace,
	);
	const tasks = options((job) => job.task, task);
	return (
		<div className="pb grid gap-2.5 border-b border-line" onChange={onUse}>
			<div className="flex items-center gap-1">
				<input
					type="search"
					className="control min-w-0 flex-1"
					aria-label="Search jobs"
					placeholder="Search name, task, schedule or owner"
					value={search}
					onChange={(event) => setSearch(event.target.value)}
				/>
				<button
					type="button"
					className={ICON_BUTTON}
					aria-label="Clear and close the filters"
					title="Clear and close the filters"
					onClick={onClose}
				>
					<Ico name="close" />
				</button>
			</div>
			<div className="grid grid-cols-2 gap-2.5">
				<select
					className="control min-w-0"
					aria-label="Filter namespace"
					value={namespace}
					onChange={(event) => set({ namespace: event.target.value })}
				>
					<option value="">My namespace</option>
					<option value={EVERY_NAMESPACE}>All namespaces</option>
					{namespaces.map((name) => (
						<option key={name}>{name}</option>
					))}
				</select>
				<select
					className="control min-w-0"
					aria-label="Filter task"
					value={task}
					onChange={(event) => set({ task: event.target.value })}
				>
					<option value="">All tasks</option>
					{tasks.map((name) => (
						<option key={name}>{name}</option>
					))}
				</select>
				<select
					className="control min-w-0"
					aria-label="Sort jobs"
					value={get("sort")}
					onChange={(event) => set({ sort: event.target.value })}
				>
					<option value="">Order of morax</option>
					{SORT_LABELS.map(([value, label]) => (
						<option key={value} value={value}>
							{label}
						</option>
					))}
				</select>
				<label className="flex items-center gap-2">
					<input
						type="checkbox"
						checked={examples}
						onChange={(event) => {
							const on = event.target.checked;
							setShowExamples(on);
							set({ examples: on ? "true" : "", namespace: "", task: "" });
						}}
					/>
					Include examples
				</label>
			</div>
		</div>
	);
}

type Latest = ReturnType<typeof useLatestRuns>;

function LastRun({ job, latest }: { job: JobSummary; latest: Latest }) {
	const state = latest.stateOf(job.id);
	if (state) return <RunStatus state={state} />;
	return (
		<Tag>
			{latest.isPending
				? "loading"
				: latest.isError
					? "not known"
					: latest.whole
						? "no run found"
						: "no recent run"}
		</Tag>
	);
}

function JobRows({
	rows,
	selected,
	namespace,
	latest,
	filterButton,
}: {
	rows: JobSummary[];
	filterButton: ReactNode;
	selected: string | null;
	/** The namespace the reader works in; a job of another one says which. */
	namespace: string | null;
	latest: Latest;
}) {
	const query = useSearchParams().toString();
	const box = useRef<HTMLDivElement>(null);
	// Opened by link: bring its row into view. Before useListPlace, so a return wins.
	useEffect(() => {
		const row = box.current?.querySelector<HTMLElement>("tr.sel");
		if (!box.current || !row) return;
		const view = box.current.getBoundingClientRect();
		const place = row.getBoundingClientRect();
		if (place.top < view.top || place.bottom > view.bottom)
			box.current.scrollTop += place.top - view.top - view.height / 3;
	}, []);
	useListPlace(box, "Jobs");
	return (
		<div ref={box} className="tw">
			<table aria-label="Jobs">
				<thead>
					<tr>
						<th scope="col">
							<span className="-my-1 flex items-center gap-1">
								Job
								{filterButton}
							</span>
						</th>
						<th scope="col">Schedule</th>
						<th scope="col">Status</th>
					</tr>
				</thead>
				<tbody>
					{rows.map((job) => (
						<tr
							key={job.id}
							data-act="job"
							className={`relative ${job.id === selected ? "sel" : ""}`}
							title={job.interval ?? undefined}
						>
							<td>
								<div className="mono">
									{/* The whole row opens the job. */}
									<Link
										href={`/jobs/${encodeURIComponent(job.id)}${query ? `?${query}` : ""}`}
										aria-label={job.id}
										aria-current={job.id === selected ? "true" : undefined}
										className="after:absolute after:inset-0"
									>
										<Breakable text={job.id} />
									</Link>
								</div>
								<div className="muted">
									{job.task || "Task not declared"}
									{namespace && job.namespace !== namespace ? (
										<>
											{" · "}
											<Tag>{job.namespace}</Tag>
										</>
									) : null}
								</div>
							</td>
							<td>
								<Schedule interval={job.interval} />
							</td>
							<td>
								<LastRun job={job} latest={latest} />
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

/** Says what a status that is missing from the list means. */
function StatusNote({ rows, latest }: { rows: JobSummary[]; latest: Latest }) {
	if (latest.problem)
		return (
			<p className="muted border-t border-line px-4 py-2 text-[13px]">
				{latest.problem}{" "}
				{latest.retry ? (
					<button type="button" className="link" onClick={latest.retry}>
						Read the status again
					</button>
				) : null}
			</p>
		);
	if (latest.isPending || latest.whole || rows.every((job) => latest.stateOf(job.id)))
		return null;
	return (
		<p className="muted border-t border-line px-4 py-2 text-[13px]">
			No recent run: not among the newest 100 runs in Airflow. The run history of the job
			shows older ones.
		</p>
	);
}

/** The job of the address, or null on the list itself. */
function useOpenJob(): string | null {
	const last = usePathname()?.match(/^\/jobs\/([^/]+)$/)?.[1];
	if (!last) return null;
	try {
		return decodeURIComponent(last);
	} catch {
		return last;
	}
}

/** The job list with the open job beside it. The list stays as it is while jobs change. */
export function JobsView({ children }: { children?: ReactNode }) {
	const { query, jobs, scoped, rows, namespace, current, examples } = useJobList();
	const { get, set } = useUrlFilters();
	const latest = useLatestRuns();
	const open = useOpenJob();
	const asked = get("namespace");
	const everywhere = asked === EVERY_NAMESPACE;
	const narrowed = Boolean(
		get("q") || get("task") || get("sort") || (asked && !everywhere && asked !== current),
	);
	const [filters, setFilters] = useState(false);
	// The pressed button goes away, so the keyboard moves on after the next render.
	const panel = useRef<HTMLElement>(null);
	const focusNext = useRef<string | null>(null);
	useEffect(() => {
		if (!focusNext.current) return;
		panel.current?.querySelector<HTMLElement>(focusNext.current)?.focus();
		focusNext.current = null;
	});
	const openFilters = () => {
		focusNext.current = "input[type=search]";
		setFilters(true);
	};
	const filterButton = filters || narrowed ? null : <FilterButton onOpen={openFilters} />;
	const failures = latest.failures(scoped.map((job) => job.id));
	const unit = scoped.length === 1 ? "job" : "jobs";
	return (
		<>
			<JobsHeader
				count={
					query.isSuccess
						? {
								n: scoped.length,
								label: failures?.count
									? `${unit}, ${failures.complete ? "" : "at least "}${failures.count} failed`
									: unit,
								tone: failures?.count ? "bad" : "",
							}
						: undefined
				}
			/>
			<Split
				list={
					<section ref={panel} className="panel lb">
						<header>
							<h3 aria-level={2}>
								{namespace ? `Jobs in ${namespace}` : "Jobs in all namespaces"}
							</h3>
							{current ? (
								<button
									type="button"
									className="btn sm"
									onClick={() =>
										set({ namespace: everywhere ? "" : EVERY_NAMESPACE })
									}
								>
									{everywhere ? `Only ${current}` : "See all namespaces"}
								</button>
							) : null}
						</header>
						{filters || narrowed ? (
							<JobFilters
								jobs={jobs}
								examples={examples}
								// Emptying the last filter does not close the panel under the reader.
								onUse={() => setFilters(true)}
								onClose={() => {
									focusNext.current = "[aria-label='Search and filter jobs']";
									setFilters(false);
									set({
										q: "",
										task: "",
										sort: "",
										namespace: everywhere ? EVERY_NAMESPACE : "",
									});
								}}
							/>
						) : null}
						{query.isPending ? (
							<div className="pb">
								<LoadingSkeleton label="Loading Morax jobs..." />
							</div>
						) : query.isError ? (
							<div className="pb">
								<LoadError
									inPanel
									title="Unable to load jobs"
									subject="Morax jobs"
									error={query.error}
									onRetry={() => void query.refetch()}
								/>
							</div>
						) : rows.length === 0 ? (
							<div className="pb muted flex items-center justify-between gap-2">
								{scoped.length
									? "No jobs found. Try changing your search or filters."
									: "No jobs in this namespace yet."}
								{filterButton}
							</div>
						) : (
							<>
								<JobRows
									rows={rows}
									selected={open ?? rows[0]?.id ?? null}
									namespace={current}
									latest={latest}
									filterButton={filterButton}
								/>
								<StatusNote rows={rows} latest={latest} />
							</>
						)}
					</section>
				}
				detail={children}
			/>
		</>
	);
}
