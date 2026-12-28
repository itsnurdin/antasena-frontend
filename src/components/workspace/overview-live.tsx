"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { InventoryNotice } from "@/components/catalog/inventory-notice";
import { inNamespace } from "@/components/jobs/job-list";
import { historyProblem } from "@/components/jobs/run-data";
import { RunStatus } from "@/components/jobs/run-status";
import { Ico } from "@/components/portal/ico";
import { Tag } from "@/components/portal/tag";
import { EpochTime } from "@/components/ui/epoch-time";
import { LoadError } from "@/components/ui/load-error";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { isNotFound } from "@/lib/access-error";
import { CATALOG_TIERS, catalogHref } from "@/lib/catalog-url";
import { describeCron } from "@/lib/cron";
import { useNamespace, useSession } from "@/lib/namespace";
import { operationsApi } from "@/lib/operations-api";
import { inventoryQuery, jobsQuery } from "@/lib/queries";
import { SAMPLE_ACTIVITY } from "@/lib/sample/home-overview";
import { useShowExamples } from "@/lib/show-examples";
import type { JobSummary } from "@/lib/types";
import {
	type CardContent,
	COLOURS,
	Empty,
	LEGEND_LINK,
	Pill,
	RowLink,
	type Share,
	ShareBar,
} from "./overview-card";
import { latestRuns, RUN_WINDOW, useRecentRuns } from "./recent-runs";

const SHOWN = 3;
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;

type Group = "bad" | "good" | "other";

/** The jobs of the chosen namespace, with how each one last ran as far as that is known. */
export function useJobHealth() {
	const { current, all } = useNamespace();
	const [examples] = useShowExamples();
	const query = useQuery(jobsQuery(examples));
	const recent = useRecentRuns();
	const last = new Map(latestRuns(recent.data?.runs ?? []).map((run) => [run.job_id, run]));
	const jobs = query.isError
		? undefined
		: query.data && inNamespace(query.data, current, all, examples);
	const groups: Record<Group, JobSummary[]> = { bad: [], good: [], other: [] };
	for (const job of jobs ?? []) {
		const state = last.get(job.id)?.state;
		groups[state === "failed" ? "bad" : state === "success" ? "good" : "other"].push(job);
	}
	const known = groups.bad.length + groups.good.length;
	return {
		query,
		recent,
		jobs,
		last,
		groups,
		/** Share of good runs among the jobs whose last run ended; null when none is known. */
		succeeded: !recent.isError && known ? Math.round((100 * groups.good.length) / known) : null,
	};
}

export function useHealthCard(health: ReturnType<typeof useJobHealth>): CardContent {
	const [wanted, setWanted] = useState<Group>("bad");
	const { query, recent, jobs, last, groups } = health;
	const link = { href: "/jobs", label: "Open Jobs" };
	if (query.isError)
		return {
			sub: "The job list could not be read",
			body: (
				<LoadError
					inPanel
					title="Job summary unavailable"
					subject="jobs"
					error={query.error}
					message="No zero count is substituted."
					retryName="Retry jobs"
					onRetry={() => void query.refetch()}
				/>
			),
			link,
		};
	if (!jobs || recent.isPending)
		return {
			sub: "Reading the jobs and their latest runs",
			body: <LoadingSkeleton label="Loading job summary…" />,
			link,
		};
	if (!jobs.length)
		return {
			sub: "No jobs yet",
			body: (
				<Empty
					icon="jobs"
					title="No jobs yet"
					text="Jobs declared for this namespace appear here."
				/>
			),
			link,
		};
	const describe = (job: JobSummary) =>
		[
			job.task,
			job.owner,
			job.interval ? (describeCron(job.interval) ?? job.interval) : "No schedule",
		]
			.filter(Boolean)
			.join(" · ");
	// Without run history the jobs are still listed, but nothing is said about how they ran.
	if (recent.isError)
		return {
			sub: `${plural(jobs.length, "job")} declared`,
			body: (
				<>
					{isNotFound(recent.error) ? (
						<p className="muted">{historyProblem(recent.error)}</p>
					) : (
						<LoadError
							inPanel
							title="Recent runs unavailable"
							subject="recent runs"
							error={recent.error}
							message={historyProblem(recent.error)}
							retryName="Retry recent runs"
							onRetry={() => void recent.refetch()}
						/>
					)}
					{jobs.slice(0, SHOWN).map((job) => (
						<RowLink
							key={job.id}
							href={`/jobs/${encodeURIComponent(job.id)}`}
							icon="jobs"
							title={job.id}
							text={describe(job)}
							tag={<Tag>not known</Tag>}
						/>
					))}
				</>
			),
			foot: "Last runs not known",
			link,
		};
	const shown: Group = groups[wanted].length
		? wanted
		: ((["bad", "good", "other"] as const).find((key) => groups[key].length) ?? "other");
	const known = groups.bad.length + groups.good.length;
	const names = { bad: "failed", good: "success", other: "other" };
	const rows = groups[shown];
	const whole = recent.data.next_offset === null && !recent.data.truncated;
	return {
		tone: groups.bad.length ? "bad" : groups.good.length === jobs.length ? "ok" : undefined,
		// Only jobs whose last run ended are counted; the rest is named, not assumed good.
		sub: known
			? `${groups.bad.length} of ${plural(known, "job")} failed in the last run${
					groups.other.length ? ` · ${groups.other.length} running or not known` : ""
				}`
			: `${plural(jobs.length, "job")}, no finished run known`,
		pill: groups.bad.length ? (
			<Pill tone="bad">Needs action</Pill>
		) : groups.good.length === jobs.length ? (
			<Pill tone="ok">Healthy</Pill>
		) : null,
		body: (
			<>
				{/* biome-ignore lint/a11y/useSemanticElements: a row of toggles, not a form part. */}
				<div className="fchips" role="group" aria-label="Job status">
					{(["bad", "good", "other"] as const).map((key) => (
						<button
							key={key}
							type="button"
							className={key === "bad" ? "bad" : key === "good" ? "ok" : ""}
							title={
								key === "other"
									? "Running, waiting, or without a run in what was read"
									: undefined
							}
							aria-pressed={key === shown}
							disabled={!groups[key].length}
							onClick={() => setWanted(key)}
						>
							<i />
							{groups[key].length} {names[key]}
						</button>
					))}
				</div>
				{rows.slice(0, SHOWN).map((job) => {
					const run = last.get(job.id);
					return (
						<RowLink
							key={job.id}
							href={`/jobs/${encodeURIComponent(job.id)}`}
							icon="jobs"
							title={job.id}
							text={describe(job)}
							tag={
								run ? (
									<span
										title={`Started ${run.started_at ?? "at an unknown time"}`}
									>
										<RunStatus state={run.state} />
									</span>
								) : (
									<Tag>no recent run</Tag>
								)
							}
						/>
					);
				})}
			</>
		),
		foot: `${rows.length > SHOWN ? `${SHOWN} of ` : ""}${rows.length} marked ${names[shown]}${
			whole ? "" : ` · from the newest ${RUN_WINDOW} runs`
		}`,
		link,
	};
}

export function useEstateCard(): CardContent {
	const { current, all } = useNamespace();
	const [examples] = useShowExamples();
	const query = useQuery(inventoryQuery({ includeExample: examples }));
	const link = { href: "/catalog", label: "Open Data catalog" };
	if (query.isError)
		return {
			sub: "The catalog could not be read",
			body: (
				<LoadError
					inPanel
					title="Catalog summary unavailable"
					subject="the catalog"
					error={query.error}
					message="No zero count is substituted."
					retryName="Retry catalog"
					onRetry={() => void query.refetch()}
				/>
			),
			link,
		};
	if (query.isPending)
		return {
			sub: "Reading the catalog",
			body: <LoadingSkeleton label="Loading catalog summary…" />,
			link,
		};
	// A partial snapshot gets no totals: they would read as the whole catalog.
	if (query.data.coverage !== "complete")
		return {
			sub: "Not counted: the catalog is incomplete",
			body: (
				<InventoryNotice
					inventory={query.data}
					refreshing={query.isFetching}
					className="block"
				/>
			),
			link,
		};
	const items = current
		? query.data.items.filter(
				(item) => item.namespace === current || (examples && !all.includes(item.namespace)),
			)
		: query.data.items;
	if (!items.length)
		return {
			sub: "0 tables in 0 databases",
			body: (
				<Empty
					icon="catalog"
					title="No tables yet"
					text="You can still read other namespaces' tables in the catalog."
				/>
			),
			link,
		};
	const views = items.filter((item) => ["view", "materialized_view"].includes(item.kind)).length;
	const databases = new Set(items.map((item) => item.database)).size;
	const pii = items.filter((item) => item.has_pii).length;
	const federated = items.filter((item) => item.federated).length;
	const undeclared = items.filter((item) => item.declared === false).length;
	const tiers: Share[] = CATALOG_TIERS.map((tier) => [
		tier,
		tier,
		items.filter((item) => item.tier === tier).length,
	]);
	const rest = items.length - tiers.reduce((sum, [, , count]) => sum + count, 0);
	// With examples the count covers more than one namespace, so the link must not name one.
	const scope = current && !examples ? current : undefined;
	const open = (changes: Record<string, string>) =>
		catalogHref(new URLSearchParams(), { namespace: scope, ...changes });
	const notes = [
		federated ? (
			<Link key="federated" className="hover:underline" href={open({ federated: "true" })}>
				{federated} fed by a sheet or by hand
			</Link>
		) : null,
		undeclared ? <span key="undeclared">{undeclared} not declared in Morax</span> : null,
	].filter(Boolean);
	return {
		sub: `${plural(items.length - views, "table")}${
			views ? ` and ${plural(views, "view")}` : ""
		} in ${plural(databases, "database")}`,
		pill: pii ? (
			<Link className="tag pill info hover:underline" href={open({ pii: "true" })}>
				{pii} with PII
			</Link>
		) : null,
		body: (
			<>
				<span className="cap">{views ? "Tables and views by tier" : "Tables by tier"}</span>
				<span className="big">{items.length}</span>
				<ShareBar
					label="Tables by tier"
					parts={[...tiers, ["untiered", "no tier", rest]]}
				/>
				<div className="sleg">
					{tiers
						.filter(([, , count]) => count)
						.map(([colour, tier, count]) => (
							<Link
								key={tier}
								className={LEGEND_LINK}
								href={open({ tier })}
								aria-label={`${tier}: ${count}. View them`}
							>
								<i className={COLOURS[colour]} />
								{tier} <b>{count}</b>
							</Link>
						))}
					{rest ? (
						<span title="Without a bronze, silver or gold tier">
							<i className={COLOURS.untiered} />
							no tier <b>{rest}</b>
						</span>
					) : null}
				</div>
				<div className="inset">
					<div>
						<span className="cap">Fresh tables</span>
						<span className="big">Not measured</span>
					</div>
					<div>
						<div className="meter">
							<i style={{ width: 0 }} />
						</div>
						<span className="cap">No freshness reading is connected yet</span>
					</div>
				</div>
			</>
		),
		foot: notes.length ? (
			<>
				{notes[0]}
				{notes[1] ? <> · {notes[1]}</> : null}
			</>
		) : (
			"Counts only what you may read"
		),
		link,
	};
}

/** The audit log where the server keeps one; otherwise the example of the design. */
export function useActivityCard(exampleRows: boolean): CardContent {
	const recorded = useSession()?.workflows_enabled === true;
	const { current } = useNamespace();
	const query = useQuery({
		queryKey: ["audit", "latest"],
		queryFn: () => operationsApi.audit(),
		enabled: recorded,
		staleTime: 60_000,
		retry: false,
	});
	const link = { href: "/access/audit", label: "Open Audit log" };
	const empty = (
		<Empty
			icon="audit"
			title="No activity yet"
			text={
				recorded
					? "Changes in this namespace are recorded here."
					: "Changes are not recorded while workflow records are off."
			}
		/>
	);
	if (!recorded) {
		const rows = exampleRows ? SAMPLE_ACTIVITY : [];
		return {
			sample: true,
			sub: rows.length ? `${rows.length} latest events` : "No activity yet",
			body: rows.length
				? rows.map((row) => (
						<div key={row.what} className="or">
							<span className="tile sm">
								<Ico name={row.icon} />
							</span>
							<span>
								{row.what}
								<small>{row.who}</small>
							</span>
							<span className="n">{row.when}</span>
						</div>
					))
				: empty,
			foot: "From the audit log",
			link,
		};
	}
	if (query.isError)
		return {
			sub: "The audit log could not be read",
			body: (
				<LoadError
					inPanel
					title="Recent activity unavailable"
					subject="the audit log"
					error={query.error}
					message="Nothing is shown because it could not be read."
					retryName="Retry recent activity"
					onRetry={() => void query.refetch()}
				/>
			),
			link,
		};
	if (query.isPending)
		return {
			sub: "Reading the audit log",
			body: <LoadingSkeleton label="Loading recent activity…" />,
			link,
		};
	const rows = query.data.items
		.filter((item) => !current || item.namespace === current)
		.slice(0, 4);
	// Older pages may still hold an event of this namespace, so an empty first page proves little.
	const older = !rows.length && query.data.before !== null;
	const newest = query.data.items.length;
	return {
		sub: rows.length
			? plural(rows.length, "latest event")
			: older
				? `None in the newest ${plural(newest, "event")}`
				: "No activity yet",
		body: rows.length ? (
			rows.map((row) => (
				<div key={row.seq} className="or">
					<span className="tile sm">
						<Ico name="audit" />
					</span>
					<span>
						{row.action} {row.resource}
						<small>{row.actor}</small>
					</span>
					<span className="n">
						<EpochTime seconds={row.at} />
					</span>
				</div>
			))
		) : older ? (
			<Empty
				icon="audit"
				title="Nothing recent here"
				text="Older events of this namespace are in the audit log."
			/>
		) : (
			empty
		),
		foot: "From the audit log",
		link,
	};
}
