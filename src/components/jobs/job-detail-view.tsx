"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { type ReactNode, useEffect } from "react";
import { DatasetLink, useKnownDatasets } from "@/components/catalog/dataset-link";
import { Detail, type RailItem, TabRail } from "@/components/portal/split";
import { SampleTag, Tag } from "@/components/portal/tag";
import { sampleOnly } from "@/components/portal/toast";
import { Breakable } from "@/components/ui/breakable";
import { LoadError } from "@/components/ui/load-error";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { isNotFound } from "@/lib/access-error";
import { jobsApi } from "@/lib/api";
import { useNamespace } from "@/lib/namespace";
import { jobsQuery } from "@/lib/queries";
import { SAMPLE_JOB_CHANGES } from "@/lib/sample/jobs";
import type { JobDetail } from "@/lib/types";
import { useUrlFilters } from "@/lib/use-url-filters";
import { JobLink } from "./job-link";
import { JobRuns } from "./job-runs";
import { JobSpec } from "./job-spec";
import { useLatestRuns } from "./latest-runs";
import { Schedule } from "./schedule";
import { TaskGraph } from "./task-graph";

const TABS: RailItem[] = [
	{ id: "spec", label: "Spec", icon: "contracts" },
	{ id: "dag", label: "Task graph", icon: "jobs" },
	{ id: "runs", label: "Run history", icon: "runs" },
	{ id: "dep", label: "Dependencies", icon: "ontology" },
	{ id: "hooks", label: "Hooks & sensors", icon: "mcp" },
	{ id: "notif", label: "Notifications", icon: "bellic" },
	{ id: "log", label: "Changelog", icon: "hist" },
];
/** Addresses of the sections this page had before it had tabs. Local help still links to one. */
const OLD_SECTIONS: Record<string, string> = {
	"#execution-history": "runs",
	"#dependencies": "dep",
	"#hooks": "hooks",
};
const PANEL = "job-panel";

function useJobTab() {
	const { get, set } = useUrlFilters();
	const asked = get("tab");
	const tab = TABS.some((item) => item.id === asked) ? asked : "spec";
	useEffect(() => {
		const old = () => {
			const next = OLD_SECTIONS[window.location.hash];
			if (next) set({ tab: next });
		};
		old();
		window.addEventListener("hashchange", old);
		return () => window.removeEventListener("hashchange", old);
	}, [set]);
	return [tab, (id: string) => set({ tab: id === "spec" ? "" : id })] as const;
}

/** One line with a neutral mark: a declared fact, not the result of a check. */
function Declared({ name, children }: { name: ReactNode; children: ReactNode }) {
	return (
		<div>
			<span className="dot idle" aria-hidden="true">
				i
			</span>
			<div className="min-w-0">
				<b className="wrap-anywhere">{name}</b>
				<div className="muted">{children}</div>
			</div>
		</div>
	);
}

function Dependencies({ job }: { job: JobDetail }) {
	// Examples included: an example job is only reachable by link, and its neighbours are examples.
	const all = useQuery(jobsQuery(true));
	const known = new Set((all.data ?? []).map((other) => other.id));
	const dependents = (all.data ?? []).filter((other) => other.dependencies.includes(job.id));
	return (
		<>
			<div>
				{job.dependencies.length ? (
					<div className="chk">
						{job.dependencies.map((id) => (
							// An id without a known job stays text, so no link leads to a missing page.
							<Declared key={id} name={known.has(id) ? <JobLink id={id} /> : id}>
								runs before this job; whether it was met is not measured
							</Declared>
						))}
					</div>
				) : (
					<p className="muted">No upstream job dependencies defined.</p>
				)}
				<p className="muted mt-2 text-[13px]">
					Dependency types: internal job, table from another job, or HTTP. HTTP parameters
					use Airflow Jinja, for example <span className="mono">{"{{ ds }}"}</span>.
				</p>
			</div>
			{/* Only a loaded job list can say that nothing depends on this job. */}
			{all.isSuccess ? (
				<div>
					<h3>Needed by</h3>
					{dependents.length ? (
						<div className="chk">
							{dependents.map((other) => (
								<Declared key={other.id} name={<JobLink id={other.id} />}>
									runs after this job
								</Declared>
							))}
						</div>
					) : (
						<p className="muted">No visible job declares a dependency on this one.</p>
					)}
				</div>
			) : null}
			<div>
				<h3>Writes to</h3>
				{job.output ? (
					<DatasetLink id={job.output} />
				) : (
					<p className="muted">No output table is declared.</p>
				)}
			</div>
		</>
	);
}

function Hooks({ hooks }: { hooks: string[] }) {
	if (!hooks.length) return <p className="muted">No hooks defined.</p>;
	return (
		<div className="chk">
			{hooks.map((hook) => (
				<Declared key={hook} name={<span className="mono">{hook}</span>}>
					declared in the job spec; its last result is not measured
				</Declared>
			))}
		</div>
	);
}

const BOXED = { border: "1px solid var(--line)", borderRadius: 6 };

/** The alert targets of a job are not in the API, so no cell may name one. */
function Notifications() {
	return (
		<>
			<div className="list" style={BOXED}>
				{["Failed", "SLA missed", "Success"].map((event) => (
					<div key={event}>
						<div className="muted w-[120px] flex-none">{event}</div>
						<div className="grow">Not connected</div>
					</div>
				))}
			</div>
			<p className="muted mt-2">
				Antasena does not read the alert targets of a job yet. The webhook target must be on
				the list of allowed hosts.
			</p>
		</>
	);
}

function Changelog() {
	return (
		<>
			<div className="list" style={BOXED}>
				{SAMPLE_JOB_CHANGES.map((change) => (
					<div key={change.id}>
						<span className="mono">{change.id}</span>
						<div className="grow">{change.title}</div>
						<span className="muted">{change.age}</span>
					</div>
				))}
			</div>
			<p className="muted mt-2">
				Example changes, not those of this job. The changelog will come from the morax git
				history, which is not connected yet.
			</p>
		</>
	);
}

function graphOf(job: JobDetail) {
	return [
		{
			label: "Dependencies",
			nodes: job.dependencies.map((id) => ({ name: id, detail: "dependency" })),
			empty: "None declared",
		},
		{
			label: "Task",
			nodes: job.task ? [{ name: job.task, detail: "task type" }] : [],
			empty: "Not declared",
			focus: true,
		},
		{
			label: "Target",
			nodes: job.output
				? [{ name: job.output.slice(job.output.indexOf(".") + 1), detail: "target" }]
				: [],
			empty: "None declared",
		},
	];
}

function JobTab({ tab, job }: { tab: string; job: JobDetail }) {
	if (tab === "dag") return <TaskGraph columns={graphOf(job)} />;
	if (tab === "runs") return <JobRuns jobId={job.id} />;
	if (tab === "dep") return <Dependencies job={job} />;
	if (tab === "hooks") return <Hooks hooks={job.hooks} />;
	if (tab === "notif") return <Notifications />;
	if (tab === "log") return <Changelog />;
	return <JobSpec job={job} />;
}

/** The buttons of the design. None of them can change a job from here, and each one says so. */
function JobActions({ job }: { job: JobDetail }) {
	const { current } = useNamespace();
	const elsewhere = current !== null && job.namespace !== current;
	const locked = {
		disabled: elsewhere,
		title: elsewhere ? `This job is in the ${job.namespace} namespace` : undefined,
	};
	return (
		<>
			<div>
				<div className="muted">
					<Schedule interval={job.interval} /> · owner {job.owner || "not declared"}
				</div>
			</div>
			<button
				type="button"
				className="btn sm"
				{...locked}
				onClick={() => sampleOnly(`Pause ${job.id}`)}
			>
				Pause
			</button>
			<button
				type="button"
				className="btn sm"
				{...locked}
				onClick={() => sampleOnly(`Change ${job.id} via MR`)}
			>
				Change via MR
			</button>
			<button
				type="button"
				className="btn sm"
				{...locked}
				onClick={() => sampleOnly(`Delete ${job.id} via MR`)}
			>
				Delete via MR
			</button>
			<Link className="btn sm pri" href={`/runs?job=${encodeURIComponent(job.id)}`}>
				Replay / backfill
			</Link>
		</>
	);
}

/** An open job: its rail of tabs and its panel, for the right side of the job list. */
export function JobDetailView({ jobId }: { jobId: string }) {
	const [tab, setTab] = useJobTab();
	const {
		data: job,
		isError,
		error,
		refetch,
	} = useQuery({
		queryKey: ["job", jobId],
		queryFn: () => jobsApi.detail(jobId),
		retry: false,
	});
	const failed = useLatestRuns().stateOf(jobId) === "failed";
	const datasetExists = useKnownDatasets().has(jobId);

	if (isError)
		return (
			<Detail icon="jobs" title={<Breakable text={jobId} />} label={jobId}>
				{isNotFound(error) ? (
					<>
						<output className="muted block">
							There is no job with this name that you can see. It may have been
							renamed or removed.
						</output>
						{datasetExists ? (
							<p className="mt-3">
								Dataset with this name: <DatasetLink id={jobId} />
							</p>
						) : null}
					</>
				) : (
					<LoadError
						inPanel
						title="Unable to load job details"
						subject={jobId}
						error={error}
						retryName="Retry job details"
						onRetry={() => void refetch()}
					/>
				)}
			</Detail>
		);

	return (
		<>
			<TabRail
				label="Job details"
				panelId={PANEL}
				value={tab}
				onChange={setTab}
				items={TABS.map((item) => ({
					...item,
					...(item.id === "runs" && failed
						? { badge: "Failed", badgeTone: "bad" as const }
						: {}),
					...(item.id === "dep" && job?.dependencies.length
						? { badge: job.dependencies.length }
						: {}),
				}))}
			/>
			<Detail
				// A new tab starts at its top.
				key={tab}
				icon="jobs"
				title={<Breakable text={jobId} />}
				label={jobId}
				panelId={PANEL}
				sections={tab === "dep"}
				tags={
					<>
						{job?.example ? <Tag>example job</Tag> : null}
						{tab === "log" ? <SampleTag /> : null}
					</>
				}
				actions={job ? <JobActions job={job} /> : undefined}
			>
				{job ? (
					<JobTab tab={tab} job={job} />
				) : (
					<LoadingSkeleton label="Loading job details..." />
				)}
			</Detail>
		</>
	);
}
