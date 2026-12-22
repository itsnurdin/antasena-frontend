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
import { InventoryNotice } from "@/components/catalog/inventory-notice";
import { Card } from "@/components/ui/card";
import { StatSkeleton } from "@/components/ui/skeleton";
import { catalogApi, jobsApi } from "@/lib/api";
import { useShowExamples } from "@/lib/show-examples";

/** One count inside a card. The number is always the returned value, never a substitute. */
function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: number }) {
	return (
		<div className="group flex items-center gap-3 rounded-md border border-line bg-surface2 p-3 transition motion-safe:hover:-translate-y-0.5 hover:border-accent hover:shadow-sm">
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

/** Counts per group, largest first, top five only. Groups with zero members are never shown. */
function topGroups(values: string[], unit: string) {
	const counts = new Map<string, number>();
	for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
	const rows = [...counts.entries()]
		.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
		.slice(0, 5);
	const max = rows[0]?.[1] ?? 1;
	return rows.map(([name, count]) => ({ name, count, unit, width: (count / max) * 100 }));
}

/** Hatched bars sized relative to the largest group. Each row carries its real count. */
function GroupBars({ heading, rows }: { heading: string; rows: ReturnType<typeof topGroups> }) {
	if (rows.length === 0) return null;
	return (
		<div className="space-y-3">
			<h3 className="text-sm text-muted">{heading}</h3>
			<ul className="space-y-2.5">
				{rows.map((row) => (
					<li
						key={row.name}
						className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1"
					>
						<span className="truncate font-mono text-xs">{row.name}</span>
						<span className="text-xs tabular-nums text-muted">
							{row.count} {row.unit}
						</span>
						<span className="col-span-2 block h-1.5 overflow-hidden rounded-full bg-surface2">
							<span
								className="block h-full rounded-full bg-accent/75"
								style={{ width: `${row.width}%` }}
							/>
						</span>
					</li>
				))}
			</ul>
		</div>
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

function CardLink({ href, children }: { href: string; children: React.ReactNode }) {
	return (
		<Link
			href={href}
			className="inline-flex min-h-11 items-center gap-1.5 font-medium text-accent hover:underline"
		>
			{children}
			<ArrowRight size={16} aria-hidden="true" />
		</Link>
	);
}

export function WorkspaceOverview() {
	const [examples, setExamples] = useShowExamples();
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
			<header className="flex flex-wrap items-end justify-between gap-4 rounded-xl border border-hl/40 bg-hero p-6 text-hero-ink shadow-sm">
				<div className="max-w-prose space-y-2">
					<p className="font-mono text-[11.5px] uppercase tracking-[0.1em] opacity-80">
						Home
					</p>
					<h1 className="text-[28px] text-hero-ink">Welcome to Antasena</h1>
					{inventory?.coverage === "complete" && tables ? (
						<p className="text-2xl font-semibold tracking-tight">
							{tables.length} datasets across{" "}
							{new Set(tables.map((table) => table.database)).size} databases
						</p>
					) : null}
					<p className="opacity-90">
						Find datasets, understand their definitions and inspect job execution
						history. Definitions visible to your session. Counts describe the returned
						inventory, not pipeline health, data quality or access grants.
					</p>
				</div>
				<label className="inline-flex min-h-11 cursor-pointer items-center gap-3 rounded-full border border-accent-ink/30 bg-surface px-4 text-sm text-ink shadow-sm hover:border-accent">
					<input
						type="checkbox"
						className="size-4 accent-accent"
						checked={examples}
						onChange={(event) => setExamples(event.target.checked)}
					/>
					Include example definitions
				</label>
			</header>
			<div className="grid gap-5 lg:grid-cols-3">
				<Card
					label="Catalog summary"
					className="lg:col-span-2"
					title="Catalog"
					footer={<CardLink href="/catalog">Explore datasets</CardLink>}
				>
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
								{/* No side padding, so it lines up with the heading. */}
								<InventoryNotice
									inventory={inventory}
									refreshing={catalog.isFetching}
									className="block py-2 text-xs"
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
								{inventory.coverage === "complete" && (
									<GroupBars
										heading="By database"
										rows={topGroups(
											tables.map((table) => table.database),
											"datasets",
										)}
									/>
								)}
							</>
						)
					)}
				</Card>
				<Card
					label="Job summary"
					title="Jobs"
					footer={<CardLink href="/jobs">Inspect jobs and history</CardLink>}
				>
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
							<>
								<dl className="grid grid-cols-1 gap-3">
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
								<GroupBars
									heading="By namespace"
									rows={topGroups(
										jobs.data.map((job) => job.namespace),
										"jobs",
									)}
								/>
							</>
						)
					)}
				</Card>
			</div>
		</div>
	);
}
