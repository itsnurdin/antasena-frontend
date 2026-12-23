"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { Breakable } from "@/components/ui/breakable";
import { LoadError } from "@/components/ui/load-error";
import { PageTitle } from "@/components/ui/page-title";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { jobsApi } from "@/lib/api";
import { inventoryQuery, jobsQuery } from "@/lib/queries";
import { JobLink } from "./job-link";
import { JobRuns } from "./job-runs";
import { Schedule } from "./schedule";

interface JobDetailViewProps {
	jobId: string;
}

function DetailField({ label, value }: { label: string; value: ReactNode }) {
	return (
		<div className="flex flex-col gap-1">
			<dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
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
						<span className="break-words font-mono text-xs">{id}</span>
					)}
				</li>
			))}
		</ul>
	);
}

/** The output table, linked once the catalog confirms it lists that dataset. */
function OutputTable({ id }: { id: string }) {
	const { data } = useQuery(inventoryQuery({ includeExample: true }));
	if (!data?.items.some((item) => item.id === id))
		return (
			<span className="font-mono text-xs">
				<Breakable text={id} />
			</span>
		);
	return (
		<Link
			href={`/catalog?table=${encodeURIComponent(id)}`}
			aria-label={id}
			className="font-mono text-xs text-accent hover:underline"
		>
			<Breakable text={id} />
		</Link>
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
	const known = new Set((all.data ?? []).map((other) => other.id));
	const dependents = (all.data ?? [])
		.filter((other) => other.dependencies.includes(jobId))
		.map((other) => other.id);

	return (
		<div className="flex flex-col gap-5">
			<Link
				href="/jobs"
				className="inline-flex w-fit items-center gap-2 text-sm text-muted hover:text-ink"
			>
				<ArrowLeft size={16} />
				Back to Jobs
			</Link>

			{isPending ? (
				<LoadingSkeleton label="Loading job details..." />
			) : isError ? (
				<LoadError
					title="Unable to load job details"
					subject={jobId}
					error={error}
					onRetry={() => void refetch()}
				/>
			) : job ? (
				<div className="flex flex-col gap-5 motion-safe:animate-[fade-in_150ms_ease-out]">
					<PageTitle
						eyebrow={`${job.namespace} / ${job.tier || "Unclassified"}`}
						title={job.id}
						mono
					>
						<p className="text-sm">
							Job definition from Morax. Execution history is retrieved from Airflow.
						</p>
					</PageTitle>

					<section className="rounded-lg border border-line bg-surface p-5">
						<h2 className="mb-4 text-lg font-semibold text-ink">Job information</h2>
						<dl className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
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
								value={job.output ? <OutputTable id={job.output} /> : null}
							/>
							<DetailField label="Specification path" value={job.source_path} />
							<DetailField label="Example job" value={job.example ? "Yes" : "No"} />
						</dl>
					</section>

					<JobRuns jobId={job.id} />

					<div className="grid gap-5 lg:grid-cols-3">
						<section className="rounded-lg border border-line bg-surface p-5">
							<h2 className="mb-4 text-lg font-semibold text-ink">Dependencies</h2>
							<h3 className="eyebrow mb-1.5">Runs after</h3>
							<JobList
								ids={job.dependencies}
								known={known}
								empty="No upstream job dependencies defined."
							/>
							{/* Only a loaded job list can say that nothing depends on this job. */}
							{all.isSuccess ? (
								<>
									<h3 className="eyebrow mt-4 mb-1.5">Needed by</h3>
									<JobList
										ids={dependents}
										known={known}
										empty="No visible job declares a dependency on this one."
									/>
								</>
							) : null}
						</section>

						<section className="rounded-lg border border-line bg-surface p-5">
							<h2 className="mb-4 text-lg font-semibold text-ink">
								Execution window
							</h2>
							{Object.keys(job.window).length ? (
								<dl className="grid gap-3 sm:grid-cols-2">
									{Object.entries(job.window).map(([key, value]) => (
										<div key={key}>
											<dt className="font-mono text-xs text-muted">{key}</dt>
											<dd className="break-words font-mono text-sm text-ink">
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

						<section className="rounded-lg border border-line bg-surface p-5">
							<h2 className="mb-4 text-lg font-semibold text-ink">Hooks</h2>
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
				</div>
			) : (
				<p className="text-sm text-muted">Job not found.</p>
			)}
		</div>
	);
}
