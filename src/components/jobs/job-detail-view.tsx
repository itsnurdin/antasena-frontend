"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertCircle, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { PageTitle } from "@/components/ui/page-title";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { jobsApi } from "@/lib/api";
import { JobRuns } from "./job-runs";

interface JobDetailViewProps {
	jobId: string;
}

function DetailField({ label, value }: { label: string; value: string | null | undefined }) {
	return (
		<div className="flex flex-col gap-1">
			<dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
			<dd className="break-words text-sm text-ink">{value || "—"}</dd>
		</div>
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
				<div role="alert" className="rounded-lg border border-line bg-surface p-5">
					<div className="flex items-center gap-2 font-medium text-ink">
						<AlertCircle size={18} />
						Unable to load job details
					</div>
					<p className="mt-2 text-sm text-muted">
						{error instanceof Error ? error.message : "Unknown error"}
					</p>
					<button
						type="button"
						onClick={() => void refetch()}
						className="mt-3 rounded-md border border-line px-3 py-2 text-sm text-ink"
					>
						Retry
					</button>
				</div>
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
							<DetailField label="Schedule" value={job.interval || "Manual"} />
							<DetailField label="Start date" value={job.start_date} />
							<DetailField label="Window preset" value={job.preset} />
							<DetailField label="Output table" value={job.output} />
							<DetailField label="Specification path" value={job.source_path} />
							<DetailField label="Example job" value={job.example ? "Yes" : "No"} />
						</dl>
					</section>

					<JobRuns jobId={job.id} />

					<div className="grid gap-5 lg:grid-cols-3">
						<section className="rounded-lg border border-line bg-surface p-5">
							<h2 className="mb-4 text-lg font-semibold text-ink">Dependencies</h2>
							{job.dependencies.length ? (
								<ul className="space-y-2">
									{job.dependencies.map((dependency) => (
										<li key={dependency} className="font-mono text-sm text-ink">
											{dependency}
										</li>
									))}
								</ul>
							) : (
								<p className="text-sm text-muted">
									No upstream job dependencies defined.
								</p>
							)}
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
