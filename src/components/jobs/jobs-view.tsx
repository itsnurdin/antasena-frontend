"use client";

import { useQuery } from "@tanstack/react-query";
import { AlertCircle, BriefcaseBusiness, Search } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { TierTag } from "@/components/catalog/badges";
import { Breakable } from "@/components/ui/breakable";
import { PageTitle } from "@/components/ui/page-title";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { accessDeniedMessage, isRetryable } from "@/lib/access-error";
import { jobsApi } from "@/lib/api";
import { useShowExamples } from "@/lib/show-examples";
import { useUrlFilters, useUrlSearch } from "@/lib/use-url-filters";

export function JobsHeader() {
	return (
		<PageTitle eyebrow="BATCH" title="Jobs">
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

	const { data, isPending, isError, error, refetch } = useQuery({
		queryKey: ["jobs", { includeExample }],
		queryFn: () => jobsApi.list({ includeExample }),
	});

	const namespaces = useMemo(
		() =>
			// The chosen one stays listed, even when no job has it.
			[...new Set([...(data ?? []).map((job) => job.namespace), namespace])]
				.filter(Boolean)
				.sort(),
		[data, namespace],
	);

	const filtered = useMemo(() => {
		const query = search.trim().toLowerCase();
		return (data ?? []).filter((job) => {
			if (namespace && job.namespace !== namespace) return false;
			if (!query) return true;
			return [job.id, job.namespace, job.owner, job.task, job.output ?? ""].some((value) =>
				value.toLowerCase().includes(query),
			);
		});
	}, [data, namespace, search]);

	return (
		<div className="flex flex-col gap-5">
			<JobsHeader />

			<div className="flex flex-wrap items-center gap-3">
				<div className="flex min-w-56 flex-1 items-center gap-2 rounded-md border border-line bg-surface px-3 py-2">
					<Search size={16} className="text-muted" />
					<input
						aria-label="Search jobs"
						className="w-full bg-transparent text-sm text-ink outline-none"
						placeholder="Search jobs, tasks or owners…"
						value={search}
						onChange={(event) => setSearch(event.target.value)}
					/>
				</div>

				<select
					aria-label="Filter namespace"
					className="rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink"
					value={namespace}
					onChange={(event) => set({ namespace: event.target.value })}
				>
					<option value="">All namespaces</option>
					{namespaces.map((value) => (
						<option key={value} value={value}>
							{value}
						</option>
					))}
				</select>

				<label className="flex items-center gap-2 text-sm text-muted">
					<input
						type="checkbox"
						checked={includeExample}
						onChange={(event) => {
							setStoredExample(event.target.checked);
							set({
								examples: event.target.checked ? "true" : "",
								namespace: "",
							});
						}}
					/>
					Include examples
				</label>
			</div>

			{isPending ? (
				<LoadingSkeleton label="Loading Morax jobs..." />
			) : isError ? (
				<div role="alert" className="rounded-lg border border-line bg-surface p-4">
					<div className="flex items-center gap-2 text-sm font-semibold text-ink">
						<AlertCircle size={18} />
						Unable to load jobs
					</div>
					<p className="mt-2 text-sm text-muted">
						{accessDeniedMessage(error, "Morax jobs") ??
							(error instanceof Error ? error.message : "Unknown API error")}
					</p>
					<button
						type="button"
						hidden={!isRetryable(error)}
						onClick={() => void refetch()}
						className="mt-3 rounded-md border border-line px-3 py-2 text-sm text-ink"
					>
						Retry
					</button>
				</div>
			) : filtered.length === 0 ? (
				<div className="rounded-lg border border-line bg-surface p-8 text-center">
					<BriefcaseBusiness className="mx-auto mb-3 text-muted" size={26} />
					<p className="font-medium text-ink">No jobs found</p>
					<p className="mt-1 text-sm text-muted">
						Try changing your search or namespace filter.
					</p>
				</div>
			) : (
				<div className="data-scroll rounded-lg border border-line bg-surface">
					<table className="w-full text-left text-sm">
						<thead className="border-b border-line text-accent">
							<tr>
								<th className="px-4 py-3 font-medium">Job</th>
								<th className="px-4 py-3 font-medium">Namespace</th>
								<th className="px-4 py-3 font-medium">Task</th>
								<th className="px-4 py-3 font-medium">Schedule</th>
								<th className="px-4 py-3 font-medium">Output</th>
							</tr>
						</thead>
						<tbody>
							{filtered.map((job) => (
								<tr
									key={job.id}
									className="border-b border-line transition-colors hover:bg-surface2 last:border-0"
								>
									<td className="px-4 py-3">
										<Link
											href={`/jobs/${encodeURIComponent(job.id)}`}
											aria-label={job.id}
											className="font-mono font-medium text-accent transition-colors break-words hover:underline"
										>
											<Breakable text={job.id} />
										</Link>
										<div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
											<TierTag tier={job.tier} />
											<span>{job.owner || "No owner specified"}</span>
										</div>
									</td>
									<td className="px-4 py-3 text-muted">{job.namespace}</td>
									<td className="whitespace-nowrap px-4 py-3 text-muted">
										{job.task || "—"}
									</td>
									<td className="whitespace-nowrap px-4 py-3 font-mono text-muted">
										{job.interval || "Manual"}
									</td>
									<td className="px-4 py-3 font-mono text-muted break-words">
										<Breakable text={job.output || "—"} />
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}

			{!isPending && !isError && (
				<p className="text-xs text-muted">
					Showing {filtered.length} of {data?.length ?? 0} Morax jobs
				</p>
			)}
		</div>
	);
}
