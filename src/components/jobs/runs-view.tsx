"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { PageTitle } from "@/components/ui/page-title";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { ApiError, runsApi } from "@/lib/api";
import { formatTimestamp } from "@/lib/format";

export function RunsView() {
	const [offset, setOffset] = useState(0);
	const runs = useQuery({
		queryKey: ["workspace-runs", offset],
		queryFn: () => runsApi.list(offset),
		retry: false,
	});
	const data = runs.data;
	return (
		<div className="space-y-5">
			<PageTitle eyebrow="BATCH" title="Runs">
				<p>
					Airflow execution history for known Morax jobs you can read, ordered by the time
					each run was eligible to start. This view never triggers a job.
				</p>
			</PageTitle>
			<button
				type="button"
				disabled={runs.isFetching}
				onClick={() => runs.refetch()}
				className="rounded-md border border-line px-3 py-2 disabled:opacity-40"
			>
				Refresh history
			</button>
			{runs.isPending ? (
				<LoadingSkeleton label="Loading run history…" />
			) : runs.isError ? (
				<p role="alert">
					{runs.error instanceof ApiError && runs.error.status === 404
						? "Run history is disabled by the operator."
						: runs.error instanceof ApiError && runs.error.status === 403
							? "You do not have permission to read run history."
							: "Run history is unavailable. Retry using Refresh history."}
				</p>
			) : (
				data && (
					<>
						{data.runs.length === 0 ? (
							<p>
								No visible runs in this history window. Use Next when available to
								check older history.
							</p>
						) : (
							<div className="overflow-x-auto rounded-lg border border-line bg-surface">
								<table
									aria-label="Workspace runs"
									className="w-full text-left text-sm"
								>
									<thead>
										<tr>
											<th className="p-3">Job</th>
											<th className="p-3">Run</th>
											<th className="p-3">State</th>
											<th className="p-3">Started at</th>
										</tr>
									</thead>
									<tbody>
										{data.runs.map((run) => (
											<tr
												key={`${run.job_id}:${run.run_id}`}
												className="border-t border-line"
											>
												<td className="p-3">
													<Link
														className="text-accent underline"
														href={`/jobs/${encodeURIComponent(run.job_id)}`}
													>
														{run.job_id}
													</Link>
												</td>
												<td className="p-3 font-mono">{run.run_id}</td>
												<td className="p-3">{run.state}</td>
												<td className="whitespace-nowrap p-3 tabular-nums">
													{run.started_at ? (
														<time
															dateTime={run.started_at}
															title={run.started_at}
														>
															{formatTimestamp(run.started_at)}
														</time>
													) : (
														"Not started"
													)}
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						)}
						{data.truncated && (
							<p>
								History browsing limit reached. Open a job for its execution
								history.
							</p>
						)}
					</>
				)
			)}
			<nav aria-label="Run history pages" className="flex items-center gap-3">
				<button
					type="button"
					className="rounded-md border border-line px-3 py-2 disabled:opacity-40"
					disabled={offset === 0 || runs.isFetching}
					onClick={() => setOffset(Math.max(0, offset - 20))}
				>
					Previous
				</button>
				<span>History window {offset / 20 + 1}</span>
				<button
					type="button"
					className="rounded-md border border-line px-3 py-2 disabled:opacity-40"
					disabled={runs.isFetching || runs.isError || data?.next_offset == null}
					onClick={() => {
						if (data?.next_offset != null) setOffset(data.next_offset);
					}}
				>
					Next
				</button>
			</nav>
			<p className="text-sm text-muted">
				Some windows may contain no visible jobs. New runs can shift history between
				refreshes.
			</p>
		</div>
	);
}
