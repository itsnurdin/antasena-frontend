"use client";

import { useQuery } from "@tanstack/react-query";
import {
	ArrowRight,
	Database,
	Eye,
	FolderTree,
	Layers,
	type LucideIcon,
	Table2,
	Workflow,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { InventoryNotice } from "@/components/catalog/inventory-notice";
import { StatSkeleton } from "@/components/ui/skeleton";
import { catalogApi, jobsApi } from "@/lib/api";

/** One count inside a card. The number is always the returned value, never a substitute. */
function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: number }) {
	return (
		<div className="group flex items-center gap-3 rounded-lg border border-line bg-surface2 p-3 transition motion-safe:hover:-translate-y-0.5 hover:border-accent hover:shadow-sm">
			<span className="grid size-10 shrink-0 place-items-center rounded-md bg-accent-soft text-accent">
				<Icon size={18} aria-hidden="true" />
			</span>
			<div className="min-w-0">
				<dt className="truncate text-xs text-muted">{label}</dt>
				<dd className="text-2xl font-semibold tabular-nums">{value}</dd>
			</div>
		</div>
	);
}

/** A card with a coloured top strip, a heading and a footer link. */
function SummaryCard({
	label,
	children,
	footer,
}: {
	label: string;
	children: React.ReactNode;
	footer: React.ReactNode;
}) {
	return (
		<section
			aria-label={label}
			className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-sm"
		>
			<div aria-hidden="true" className="h-1 bg-linear-to-r from-accent to-hl" />
			<div className="flex flex-1 flex-col gap-4 p-5">{children}</div>
			<footer className="border-t border-line bg-surface2 px-5 py-3">{footer}</footer>
		</section>
	);
}

function RetryButton({ onClick, label }: { onClick: () => void; label: string }) {
	return (
		<button
			type="button"
			className="min-h-11 rounded-md border border-line bg-surface px-4 text-accent hover:border-accent"
			onClick={onClick}
		>
			{label}
		</button>
	);
}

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
		<div className="space-y-6">
			<header className="flex flex-wrap items-end justify-between gap-4">
				<div className="space-y-2">
					<p className="eyebrow">Workspace</p>
					<h1 className="text-[28px]">Workspace overview</h1>
					<p className="max-w-prose text-muted">
						Definitions visible to your session. Counts describe the returned inventory,
						not pipeline health, data quality or access grants.
					</p>
				</div>
				<label className="inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-full border border-line bg-surface px-4 text-sm shadow-sm hover:border-accent">
					<input
						type="checkbox"
						className="size-4 accent-accent"
						checked={examples}
						onChange={(event) => setExamples(event.target.checked)}
					/>
					Include example definitions
				</label>
			</header>
			{inventory?.coverage === "complete" && tables && (
				<p className="text-2xl font-semibold tracking-tight">
					{tables.length} datasets across{" "}
					{new Set(tables.map((table) => table.database)).size} databases
				</p>
			)}
			<div className="grid gap-5 md:grid-cols-2">
				<SummaryCard
					label="Catalog summary"
					footer={
						<Link
							href="/catalog"
							className="inline-flex min-h-11 items-center gap-1.5 font-medium text-accent hover:underline"
						>
							Explore datasets
							<ArrowRight size={16} aria-hidden="true" />
						</Link>
					}
				>
					<h2 className="text-xl">Catalog</h2>
					{catalog.isPending ? (
						<output className="block text-sm text-muted">
							<span className="sr-only">Loading catalog summary…</span>
							<StatSkeleton />
						</output>
					) : catalog.isError ? (
						<div role="alert" className="space-y-3">
							<p>Catalog summary unavailable. No zero count is substituted.</p>
							<RetryButton onClick={() => catalog.refetch()} label="Retry catalog" />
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
									<dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
										<Stat
											icon={Database}
											label="Datasets"
											value={tables.length}
										/>
										<Stat
											icon={Layers}
											label="Databases"
											value={
												new Set(tables.map((table) => table.database)).size
											}
										/>
										<Stat
											icon={Table2}
											label="Tables"
											value={
												tables.filter((table) => table.kind === "table")
													.length
											}
										/>
										<Stat
											icon={Eye}
											label="Views and materialized views"
											value={
												tables.filter((table) =>
													["view", "materialized_view"].includes(
														table.kind,
													),
												).length
											}
										/>
									</dl>
								) : null}
							</>
						)
					)}
				</SummaryCard>
				<SummaryCard
					label="Job summary"
					footer={
						<Link
							href="/jobs"
							className="inline-flex min-h-11 items-center gap-1.5 font-medium text-accent hover:underline"
						>
							Inspect jobs and history
							<ArrowRight size={16} aria-hidden="true" />
						</Link>
					}
				>
					<h2 className="text-xl">Jobs</h2>
					{jobs.isPending ? (
						<output className="block">
							<span className="sr-only">Loading job summary…</span>
							<StatSkeleton count={2} />
						</output>
					) : jobs.isError ? (
						<div role="alert" className="space-y-3">
							<p>Job summary unavailable or unauthorized.</p>
							<RetryButton onClick={() => jobs.refetch()} label="Retry jobs" />
						</div>
					) : (
						jobs.data && (
							<dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
								<Stat
									icon={Workflow}
									label="Job definitions"
									value={jobs.data.length}
								/>
								<Stat
									icon={FolderTree}
									label="Namespaces with jobs"
									value={new Set(jobs.data.map((job) => job.namespace)).size}
								/>
							</dl>
						)
					)}
				</SummaryCard>
			</div>
		</div>
	);
}
