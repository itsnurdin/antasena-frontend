"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarRange, FileText, History, Plug, Workflow } from "lucide-react";
import type { ReactNode } from "react";
import { DatasetLink, useKnownDatasets } from "@/components/catalog/dataset-link";
import { BackLink } from "@/components/governance/shared";
import { Breakable } from "@/components/ui/breakable";
import { LoadError } from "@/components/ui/load-error";
import { MissingRecord } from "@/components/ui/missing-record";
import { PageTitle } from "@/components/ui/page-title";
import { WithRail } from "@/components/ui/section-rail";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { isNotFound } from "@/lib/access-error";
import { jobsApi } from "@/lib/api";
import { jobsQuery } from "@/lib/queries";
import { JobLink } from "./job-link";
import { JobRuns } from "./job-runs";
import { Schedule } from "./schedule";

interface JobDetailViewProps {
	jobId: string;
}

function DetailField({ label, value }: { label: string; value: ReactNode }) {
	return (
		<div className="flex flex-col gap-1">
			<dt className="text-xs text-muted">{label}</dt>
			<dd className="break-words text-sm text-ink">{value || "—"}</dd>
		</div>
	);
}

/** Jobs by id. An id without a known job stays text, so no link leads to a missing page. */
function JobList({ ids, known, empty }: { ids: string[]; known: Set<string>; empty: string }) {
	if (!ids.length) return <p className="text-sm text-muted">{empty}</p>;
	return (
		<ul className="space-y-1.5">
			{ids.map((id) => (
				<li key={id}>
					{known.has(id) ? (
						<JobLink id={id} />
					) : (
						<span className="break-words">{id}</span>
					)}
				</li>
			))}
		</ul>
	);
}

export function JobDetailView({ jobId }: JobDetailViewProps) {
	const {
		data: job,
		isPending,
		isError,
		error,
		refetch,
	} = useQuery({
		queryKey: ["job", jobId],
		queryFn: () => jobsApi.detail(jobId),
		retry: false,
	});

	// Examples included: an example job is only reachable by link, and its neighbours are examples.
	const all = useQuery(jobsQuery(true));
	const datasetExists = useKnownDatasets().has(jobId);
	const known = new Set((all.data ?? []).map((other) => other.id));
	const dependents = (all.data ?? [])
		.filter((other) => other.dependencies.includes(jobId))
		.map((other) => other.id);

	return (
		<div className="flex flex-col gap-4">
			<BackLink href="/jobs" label="Back to Jobs" />

			{isPending ? (
				<LoadingSkeleton label="Loading job details..." />
			) : isError && isNotFound(error) ? (
				<MissingRecord
					id={jobId}
					title="There is no job with this name that you can see. It may have been renamed or removed."
				>
					{datasetExists ? (
						<span>
							Dataset with this name: <DatasetLink id={jobId} />
						</span>
					) : null}
				</MissingRecord>
			) : isError ? (
				<LoadError
					title="Unable to load job details"
					subject={jobId}
					error={error}
					onRetry={() => void refetch()}
				/>
			) : job ? (
				<WithRail
					sections={[
						{ id: "job-information", label: "Details", icon: FileText },
						{ id: "execution-history", label: "Run history", icon: History },
						{ id: "dependencies", label: "Dependencies", icon: Workflow },
						{ id: "execution-window", label: "Window", icon: CalendarRange },
						{ id: "hooks", label: "Hooks", icon: Plug },
					]}
				>
					<PageTitle
						eyebrow={`${job.namespace} / ${job.tier || "Unclassified"}`}
						title={job.id}
						record
					>
						<p className="text-sm">
							Job definition from Morax. Execution history is retrieved from Airflow.
						</p>
					</PageTitle>

					<section id="job-information" className="card scroll-mt-3 p-5">
						<h2 className="mb-4">Job information</h2>
						<dl className="grid grid-cols-1 gap-5 @lg:grid-cols-2 @3xl:grid-cols-3">
							<DetailField label="Owner" value={job.owner} />
							<DetailField label="Namespace" value={job.namespace} />
							<DetailField label="Task type" value={job.task} />
							<DetailField
								label="Schedule"
								value={<Schedule interval={job.interval} />}
							/>
							<DetailField label="Start date" value={job.start_date} />
							<DetailField label="Window preset" value={job.preset} />
							<DetailField
								label="Output table"
								value={job.output ? <DatasetLink id={job.output} /> : null}
							/>
							<DetailField
								label="Specification path"
								value={<Breakable text={job.source_path} />}
							/>
							<DetailField label="Example job" value={job.example ? "Yes" : "No"} />
						</dl>
					</section>

					<JobRuns jobId={job.id} />

					<div className="grid gap-4 @3xl:grid-cols-3">
						<section id="dependencies" className="card scroll-mt-3 p-5">
							<h2 className="mb-4">Dependencies</h2>
							<h3 className="mb-1.5">Runs after</h3>
							<JobList
								ids={job.dependencies}
								known={known}
								empty="No upstream job dependencies defined."
							/>
							{/* Only a loaded job list can say that nothing depends on this job. */}
							{all.isSuccess ? (
								<>
									<h3 className="mt-4 mb-1.5">Needed by</h3>
									<JobList
										ids={dependents}
										known={known}
										empty="No visible job declares a dependency on this one."
									/>
								</>
							) : null}
						</section>

						<section id="execution-window" className="card scroll-mt-3 p-5">
							<h2 className="mb-4">Execution window</h2>
							{Object.keys(job.window).length ? (
								<dl className="grid gap-3 @lg:grid-cols-2">
									{Object.entries(job.window).map(([key, value]) => (
										<div key={key}>
											<dt className="text-xs text-muted">{key}</dt>
											<dd className="break-words text-sm text-ink">
												{value}
											</dd>
										</div>
									))}
								</dl>
							) : (
								<p className="text-sm text-muted">
									No execution window settings defined.
								</p>
							)}
						</section>

						<section id="hooks" className="card scroll-mt-3 p-5">
							<h2 className="mb-4">Hooks</h2>
							{job.hooks.length ? (
								<ul className="list-inside list-disc text-sm text-ink">
									{job.hooks.map((hook) => (
										<li key={hook}>{hook}</li>
									))}
								</ul>
							) : (
								<p className="text-sm text-muted">No hooks defined.</p>
							)}
						</section>
					</div>
				</WithRail>
			) : (
				<p className="text-sm text-muted">Job not found.</p>
			)}
		</div>
	);
}
