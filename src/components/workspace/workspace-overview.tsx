"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Boxes, Database } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { InventoryNotice } from "@/components/catalog/inventory-notice";
import { Card } from "@/components/ui/card";
import { LoadError } from "@/components/ui/load-error";
import { PageTitle } from "@/components/ui/page-title";
import { LoadingSkeleton, Skeleton } from "@/components/ui/skeleton";
import { catalogHref } from "@/lib/catalog-url";
import { inventoryQuery, jobsQuery } from "@/lib/queries";
import { useShowExamples } from "@/lib/show-examples";
import type { CatalogSummary } from "@/lib/types";
import { RecentRuns } from "./recent-runs";
import { TierFlow } from "./tier-flow";

function CardLink({ href, children }: { href: string; children: string }) {
	return (
		<Link
			href={href}
			className="inline-flex items-center gap-2 font-medium text-accent underline-offset-4 hover:underline"
		>
			{children}
			<ArrowRight size={16} aria-hidden="true" />
		</Link>
	);
}

/** A named count that opens what it counted. The number is always the returned value. */
function CountRow({ href, label, value }: { href: string; label: ReactNode; value: number }) {
	return (
		<li>
			<Link
				href={href}
				className="-mx-2 flex items-baseline justify-between gap-3 rounded-sm px-2 py-1.5 hover:bg-accent-soft"
			>
				<span className="min-w-0 truncate">{label}</span>
				<span className="font-semibold tabular-nums">{value}</span>
			</Link>
		</li>
	);
}

/** Totals in one sentence: the shape of the catalog before its parts. */
function Totals({ tables }: { tables: CatalogSummary[] }) {
	const views = tables.filter((t) => ["view", "materialized_view"].includes(t.kind)).length;
	const parts: [string, number][] = [
		["Datasets", tables.length],
		["Databases", new Set(tables.map((table) => table.database)).size],
		["Tables", tables.filter((table) => table.kind === "table").length],
		["Views", views],
	];
	return (
		<dl className="flex flex-wrap gap-x-4">
			{parts.map(([label, value]) => (
				<div key={label} className="flex items-baseline gap-1.5">
					<dt>{label}</dt>
					<dd className="font-semibold tabular-nums text-ink">{value}</dd>
				</div>
			))}
		</dl>
	);
}

/** What to know before using a dataset, as counts that open exactly those datasets. */
function HandleWithCare({ tables }: { tables: CatalogSummary[] }) {
	const undeclared = tables.filter((table) => table.declared === false).length;
	return (
		<div className="border-t border-line pt-4">
			<h3 className="mb-1">Handle with care</h3>
			<ul className="grid gap-x-10 md:grid-cols-2">
				<CountRow
					href={catalogHref(new URLSearchParams(), { pii: "true" })}
					label="Datasets with personal data (PII)"
					value={tables.filter((table) => table.has_pii).length}
				/>
				<CountRow
					href={catalogHref(new URLSearchParams(), { federated: "true" })}
					label="Fed by a spreadsheet or by hand"
					value={tables.filter((table) => table.federated).length}
				/>
			</ul>
			{undeclared ? (
				<p className="text-muted">
					{undeclared} found in ClickHouse but not declared in Morax.
				</p>
			) : null}
		</div>
	);
}

function countBy(values: string[]): [string, number][] {
	const counts = new Map<string, number>();
	for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
	return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** `children` is shown below the catalog, beside the jobs. */
export function WorkspaceOverview({ children }: { children?: ReactNode }) {
	const [examples, setExamples] = useShowExamples();
	const catalog = useQuery(inventoryQuery({ includeExample: examples }));
	const jobs = useQuery(jobsQuery(examples));
	const inventory = catalog.isError ? undefined : catalog.data;
	const tables = inventory?.items;
	const complete = inventory?.coverage === "complete";
	return (
		<div className="space-y-4">
			<PageTitle
				title="Welcome to Antasena"
				aside={
					<label className="flex min-h-9 cursor-pointer items-center gap-2 text-muted hover:text-ink">
						<input
							type="checkbox"
							className="size-4 accent-accent"
							checked={examples}
							onChange={(event) => setExamples(event.target.checked)}
						/>
						Include example definitions
					</label>
				}
			>
				<p>Find datasets, understand their definitions and see how the latest jobs ran.</p>
			</PageTitle>
			{/* Two reasons to come here, side by side: find data, and see how the jobs ran. */}
			<div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
				<div className="flex min-w-0 flex-col gap-4">
					<Card
						label="Catalog summary"
						title="Data catalog"
						icon={Database}
						// A partial snapshot gets no totals: they would read as the whole catalog.
						summary={complete && tables ? <Totals tables={tables} /> : null}
						footer={<CardLink href="/catalog">Explore datasets</CardLink>}
					>
						{catalog.isPending ? (
							<output className="block space-y-4">
								<span className="sr-only">Loading catalog summary…</span>
								<Skeleton className="h-5 w-80" />
								<Skeleton className="h-2 w-full" />
								<Skeleton className="h-48 w-full" />
							</output>
						) : catalog.isError ? (
							<LoadError
								inPanel
								title="Catalog summary unavailable"
								subject="the catalog"
								error={catalog.error}
								message="No zero count is substituted."
								retryName="Retry catalog"
								onRetry={() => void catalog.refetch()}
							/>
						) : inventory && tables ? (
							<>
								{complete ? (
									<>
										<TierFlow items={tables} />
										<HandleWithCare tables={tables} />
									</>
								) : null}
								<InventoryNotice
									inventory={inventory}
									refreshing={catalog.isFetching}
									className={
										complete
											? "flex flex-wrap gap-x-2 text-xs text-muted"
											: "block"
									}
								/>
							</>
						) : null}
					</Card>
					{children}
				</div>
				<Card
					label="Job summary"
					title="Jobs"
					icon={Boxes}
					summary="The latest run of each job, failures first"
					footer={
						<div className="flex flex-wrap gap-x-6 gap-y-1">
							<CardLink href="/runs">All runs</CardLink>
							<CardLink href="/jobs">All jobs</CardLink>
						</div>
					}
				>
					{jobs.isPending ? (
						<LoadingSkeleton label="Loading job summary…" />
					) : (
						<>
							<RecentRuns
								known={
									examples || jobs.isError
										? undefined
										: new Set(jobs.data.map((job) => job.id))
								}
							/>
							<div className="border-t border-line pt-3">
								{jobs.isError ? (
									<LoadError
										inPanel
										title="Job summary unavailable"
										subject="jobs"
										error={jobs.error}
										message="No zero count is substituted."
										retryName="Retry jobs"
										onRetry={() => void jobs.refetch()}
									/>
								) : (
									<ul>
										<CountRow
											href="/jobs"
											label="Job definitions"
											value={jobs.data.length}
										/>
										{countBy(jobs.data.map((job) => job.namespace)).map(
											([name, count]) => (
												<CountRow
													key={name}
													href={`/jobs?namespace=${encodeURIComponent(name)}`}
													label={
														<span className="text-muted">
															in {name}
														</span>
													}
													value={count}
												/>
											),
										)}
									</ul>
								)}
							</div>
						</>
					)}
				</Card>
			</div>
			<p className="text-xs text-muted">
				Counts describe the definitions visible to your session, not data quality or access
				grants. Run states are what Airflow reported. A tier is a declared label; it does
				not establish quality or approval.
			</p>
		</div>
	);
}
