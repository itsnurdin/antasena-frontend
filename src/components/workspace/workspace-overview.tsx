"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { InventoryNotice } from "@/components/catalog/inventory-notice";
import { catalogApi, jobsApi } from "@/lib/api";

export function WorkspaceOverview() {
	const [examples, setExamples] = useState(false);
	const catalog = useQuery({
		queryKey: ["overview-catalog", examples],
		queryFn: () => catalogApi.inventory({ includeExample: examples }),
		retry: false,
	});
	const jobs = useQuery({
		queryKey: ["overview-jobs", examples],
		queryFn: () => jobsApi.list({ includeExample: examples }),
		retry: false,
	});
	const inventory = catalog.isError ? undefined : catalog.data;
	const tables = inventory?.items;
	return (
		<div className="space-y-5">
			<h1 className="text-[28px]">Workspace overview</h1>
			<p className="max-w-prose text-muted">
				Definitions visible to your session. Counts describe the returned inventory, not
				pipeline health, data quality or access grants.
			</p>
			<label className="flex items-center gap-2 text-sm">
				<input
					type="checkbox"
					checked={examples}
					onChange={(event) => setExamples(event.target.checked)}
				/>
				Include example definitions
			</label>
			<div className="grid gap-4 md:grid-cols-2">
				<section
					aria-label="Catalog summary"
					className="space-y-3 rounded-lg border border-line bg-surface p-5"
				>
					<h2 className="text-xl">Catalog</h2>
					{catalog.isPending ? (
						<output>Loading catalog summary…</output>
					) : catalog.isError ? (
						<div role="alert">
							<p>Catalog summary unavailable. No zero count is substituted.</p>
							<button
								type="button"
								className="underline"
								onClick={() => catalog.refetch()}
							>
								Retry catalog
							</button>
						</div>
					) : (
						inventory &&
						tables && (
							<>
								<InventoryNotice
									inventory={inventory}
									refreshing={catalog.isFetching}
								/>
								{inventory.coverage === "complete" ? (
									<dl className="grid grid-cols-2 gap-2">
										<dt>Datasets</dt>
										<dd>{tables.length}</dd>
										<dt>Databases</dt>
										<dd>
											{new Set(tables.map((table) => table.database)).size}
										</dd>
										<dt>Tables</dt>
										<dd>
											{
												tables.filter((table) => table.kind === "table")
													.length
											}
										</dd>
										<dt>Views and materialized views</dt>
										<dd>
											{
												tables.filter((table) =>
													["view", "materialized_view"].includes(
														table.kind,
													),
												).length
											}
										</dd>
									</dl>
								) : null}
							</>
						)
					)}
					<Link href="/catalog" className="text-accent underline">
						Explore datasets
					</Link>
				</section>
				<section
					aria-label="Job summary"
					className="space-y-3 rounded-lg border border-line bg-surface p-5"
				>
					<h2 className="text-xl">Jobs</h2>
					{jobs.isPending ? (
						<output>Loading job summary…</output>
					) : jobs.isError ? (
						<div role="alert">
							<p>Job summary unavailable or unauthorized.</p>
							<button
								type="button"
								className="underline"
								onClick={() => jobs.refetch()}
							>
								Retry jobs
							</button>
						</div>
					) : (
						jobs.data && (
							<dl className="grid grid-cols-2 gap-2">
								<dt>Job definitions</dt>
								<dd>{jobs.data.length}</dd>
								<dt>Namespaces with jobs</dt>
								<dd>{new Set(jobs.data.map((job) => job.namespace)).size}</dd>
							</dl>
						)
					)}
					<Link href="/jobs" className="text-accent underline">
						Inspect jobs and history
					</Link>
				</section>
			</div>
		</div>
	);
}
