"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { type ReactNode, useState } from "react";
import { PageHead } from "@/components/portal/page-head";
import { Detail, SectionRail, Split } from "@/components/portal/split";
import { SampleTag, Tag, type Tone } from "@/components/portal/tag";
import { sampleOnly } from "@/components/portal/toast";
import { EpochTime } from "@/components/ui/epoch-time";
import { LoadError } from "@/components/ui/load-error";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { operationsApi, type WorkflowRequest } from "@/lib/operations-api";
import { SAMPLE_CHANGES } from "@/lib/sample/changes";
import { DECISION, DISABLED_MESSAGE, useRecords, useSessionQuery } from "./records";

type SampleChange = (typeof SAMPLE_CHANGES)[number];

const STATE: Record<SampleChange["st"], [string, Tone]> = {
	review: ["Waiting for approval", "warn"],
	ci: ["CI running", "info"],
	blocked: ["Blocked", "bad"],
	merged: ["Merged", "ok"],
};
const MORAX_CHECKS = [
	"Governance",
	"Consistency",
	"Validate (verify specs)",
	"Plan",
	"Path matches namespace",
];
const RBAC_CHECKS = ["Config schema", "tofu plan (no apply)", "Path matches owner"];
const APPROVERS = ["Nurdin S.", "Dewi P."];
const MARK = { ok: "✓", bad: "×", run: "…", idle: "-" };
const EXAMPLE = "Example merge request. It does not exist in GitLab.";

function repoOf(change: SampleChange) {
	return "repo" in change ? change.repo : "morax";
}

/** One row of the list. The button fills the row, so the whole row is the target. */
function Row({
	current,
	onOpen,
	tag,
	meta,
	children,
}: {
	current: boolean;
	onOpen: () => void;
	tag: ReactNode;
	meta: ReactNode;
	children: ReactNode;
}) {
	return (
		<div
			aria-current={current ? "true" : undefined}
			className="relative cursor-pointer"
			style={current ? { background: "var(--accent-soft)" } : undefined}
		>
			<button
				type="button"
				aria-pressed={current}
				className="grow text-left after:absolute after:inset-0"
				onClick={onOpen}
			>
				{children}
				<span className="muted block">{meta}</span>
			</button>
			{tag}
		</div>
	);
}

/** Added and removed lines of one file. */
function Diff({ path, lines }: { path?: string; lines: readonly string[] }) {
	return (
		<ScrollArea as="pre" label="Changed lines" className="code dif">
			{path ? <span className="c">{`${path}\n`}</span> : null}
			{lines.map((line, index) => {
				const tone = /^(\+\+\+|---|@@)/.test(line)
					? "c"
					: line.startsWith("+")
						? "pl"
						: line.startsWith("-")
							? "mi"
							: undefined;
				return (
					// biome-ignore lint/suspicious/noArrayIndexKey: lines never move.
					<span key={index} className={tone}>
						{index < lines.length - 1 ? `${line}\n` : line}
					</span>
				);
			})}
		</ScrollArea>
	);
}

function SampleDetail({ change, tagged }: { change: SampleChange; tagged: boolean }) {
	const rbac = repoOf(change) === "rbac";
	const checks = rbac ? RBAC_CHECKS : MORAX_CHECKS;
	const at = change.ci === "ok" ? checks.length : change.ci === "bad" ? 2 : checks.length - 2;
	const reviewers = rbac ? ["the platform team"] : APPROVERS.filter((name) => name !== change.by);
	return (
		<Detail
			key={change.id}
			icon="reviews"
			title={`${change.id} ${change.title}`}
			tags={
				<>
					{tagged ? <SampleTag what={EXAMPLE} /> : null}
					<Tag tone={STATE[change.st][1]}>{STATE[change.st][0]}</Tag>
				</>
			}
			actions={
				<div>
					<div className="muted">
						{change.by} · namespace {change.ns} · repo {repoOf(change)}
					</div>
				</div>
			}
			sections
		>
			<div>
				<h3 id="change-checks">CI checks</h3>
				<div className="chk">
					{checks.map((name, index) => {
						const state =
							index < at
								? "ok"
								: index > at
									? "idle"
									: change.ci === "bad"
										? "bad"
										: "run";
						return (
							<div key={name}>
								<span className={`dot ${state}`}>{MARK[state]}</span>
								<span>{name}</span>
							</div>
						);
					})}
				</div>
				{"err" in change ? <p className="mt-2 text-bad">{change.err}</p> : null}
			</div>
			<div>
				<h3 id="change-files">Changes</h3>
				{change.diff.map(([path, lines]) => (
					<Diff
						key={path}
						path={path}
						lines={lines.map((line) => `${line[0]} ${line.slice(1)}`)}
					/>
				))}
			</div>
			<div>
				<h3 id="change-approvals">Approvals</h3>
				<p>
					{change.st === "merged"
						? "Already merged in GitLab."
						: `Reviewer: ${reviewers.join(" or ")}`}
				</p>
				<p className="muted">
					{rbac
						? "The rbac repo only holds the structure: groups, roles and policies. Who is a member is decided there, not here."
						: "The decision is made in GitLab: only a Maintainer can merge to a protected branch, and CI checks the path against the namespace. Antasena does not store approvals."}
				</p>
				<div className="mt-2">
					<button
						type="button"
						className="btn pri"
						onClick={() => sampleOnly(`Review ${change.id} in GitLab`)}
					>
						Review in GitLab
					</button>
				</div>
			</div>
		</Detail>
	);
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
	return (
		<div>
			<span className="muted w-36 shrink-0">{name}</span>
			<div className="grow whitespace-pre-wrap">{children}</div>
		</div>
	);
}

function RecordDetail({ item }: { item: WorkflowRequest }) {
	const { body } = item;
	const validation = body.validation;
	return (
		<Detail
			key={item.id}
			icon="reviews"
			title={body.title}
			tags={<Tag tone="acc">{item.status}</Tag>}
			actions={
				<div>
					<div className="muted">
						{item.actor} · namespace {item.namespace} · {item.kind} · recorded{" "}
						<EpochTime seconds={item.created_at} />
					</div>
				</div>
			}
			sections
			label="Request record"
		>
			<div>
				<h3 id="record-request">Request</h3>
				<p className="whitespace-pre-wrap">{body.justification}</p>
				<p className="mono muted mt-2 break-all">{item.id}</p>
			</div>
			<div>
				<h3 id="record-change">Requested change</h3>
				{item.kind === "job" ? (
					<ScrollArea as="pre" label="Requested change" className="code max-h-96">
						{validation?.yaml}
					</ScrollArea>
				) : (
					<div className="list">
						<Fact name="Dataset">{body.dataset ?? "Not set"}</Fact>
						{item.kind === "access" ? (
							<Fact name="Scope">{body.scope}</Fact>
						) : (
							<Fact name="Proposed change">{body.proposed_change}</Fact>
						)}
					</div>
				)}
			</div>
			{item.kind === "job" ? (
				<div>
					<h3 id="record-files">Proposed YAML and asset changes</h3>
					{validation?.diff ? (
						<Diff lines={validation.diff.split("\n")} />
					) : (
						<ScrollArea as="pre" label="Assets" className="code max-h-96">
							{JSON.stringify(body.assets, null, 2)}
						</ScrollArea>
					)}
				</div>
			) : null}
			<div>
				<h3 id="record-decision">Decision</h3>
				<p>{DECISION[item.kind]}</p>
				<p>
					Applied: {item.applied ? "yes" : "no"} · Execution: {item.execution}
				</p>
				{item.note ? <p className="muted">{item.note}</p> : null}
			</div>
		</Detail>
	);
}

export function ReviewsPage() {
	const session = useSessionQuery();
	const disabled = session.data?.workflows_enabled === false;
	const { list, failed, items, total } = useRecords(!session.isPending && !disabled);
	const records = disabled ? undefined : items;
	const [chosen, setChosen] = useState("");
	const sample =
		SAMPLE_CHANGES.find((change) => change.id === chosen) ??
		(records?.length || (!disabled && !items) ? undefined : SAMPLE_CHANGES[0]);
	const record = sample
		? undefined
		: (records?.find((item) => item.id === chosen) ?? records?.[0]);
	const detail = useQuery({
		queryKey: ["request", record?.id],
		queryFn: () => operationsApi.detail(record?.id ?? ""),
		enabled: Boolean(record),
	});
	// Only what was read for this record; a failed refresh withdraws it.
	const item = detail.isError ? undefined : detail.data;
	const waiting = SAMPLE_CHANGES.filter((change) => change.st === "review").length;
	return (
		<>
			<PageHead
				title="Change requests"
				count={
					disabled
						? { n: waiting, label: "waiting for approval", tone: "warn" }
						: records
							? { n: total, label: total === 1 ? "request" : "requests" }
							: undefined
				}
				aside={
					disabled ? (
						<SampleTag what="Example merge requests, not read from GitLab." />
					) : null
				}
			>
				Requests are kept here as records. Nothing is approved, rejected, applied or granted
				from this page: changes are reviewed as merge requests in Morax, access in the RBAC
				repository.{disabled ? ` ${DISABLED_MESSAGE}` : null}
			</PageHead>
			<Split
				list={
					<section className="panel lb">
						<header>
							<h3 aria-level={2}>Change requests</h3>
							<Link href="/metadata/change" className="lk -my-1">
								Propose metadata change
							</Link>
						</header>
						<div className="list">
							{!disabled && failed ? (
								<div>
									<LoadError
										title="Requests unavailable or unauthorized"
										subject="these requests"
										error={list.error}
										message="Nothing is shown because it could not be read."
										inPanel
										onRetry={() => void list.refetch()}
									/>
								</div>
							) : null}
							{!disabled && list.isPending ? (
								<LoadingSkeleton label="Loading requests…" className="p-4" />
							) : null}
							{records?.length === 0 ? (
								<div className="muted">
									No requests visible to your current policy.
								</div>
							) : null}
							{records?.map((r) => (
								<Row
									key={r.id}
									current={record?.id === r.id}
									onOpen={() => setChosen(r.id)}
									tag={<Tag>{r.status}</Tag>}
									meta={
										<>
											{r.actor} · {r.namespace} ·{" "}
											<EpochTime seconds={r.created_at} />
										</>
									}
								>
									<Tag tone="acc">{r.kind}</Tag> {r.body.title}
								</Row>
							))}
							{records && total > 0 ? (
								<div className="muted">
									<span className="grow">
										Showing {records.length} of {total} requests, newest first.
									</span>
								</div>
							) : null}
							{records && list.isFetchNextPageError ? (
								<div role="alert">Older requests could not be loaded.</div>
							) : null}
							{records && list.hasNextPage ? (
								<div>
									<button
										type="button"
										className="btn"
										disabled={list.isFetchingNextPage}
										onClick={() => void list.fetchNextPage()}
									>
										{list.isFetchingNextPage
											? "Loading older requests…"
											: "Load older requests"}
									</button>
								</div>
							) : null}
							{!disabled ? (
								<div className="muted">
									<span className="grow">Example merge requests</span>
									<SampleTag what={EXAMPLE} />
								</div>
							) : null}
							{SAMPLE_CHANGES.map((change) => (
								<Row
									key={change.id}
									current={sample?.id === change.id}
									onOpen={() => setChosen(change.id)}
									tag={
										<Tag tone={STATE[change.st][1]}>{STATE[change.st][0]}</Tag>
									}
									meta={`${change.by} · ${change.age} ago`}
								>
									<b className="mono">{change.id}</b>{" "}
									<Tag tone={repoOf(change) === "rbac" ? "warn" : "acc"}>
										{repoOf(change)}
									</Tag>{" "}
									{change.title}
								</Row>
							))}
						</div>
					</section>
				}
				rail={
					sample ? (
						<SectionRail
							key={sample.id}
							items={[
								{ id: "change-checks", label: "CI", icon: "quality" },
								{ id: "change-files", label: "Changes", icon: "drift" },
								{ id: "change-approvals", label: "Approvals", icon: "acc_roles" },
							]}
						/>
					) : item ? (
						<SectionRail
							key={item.id}
							items={[
								{ id: "record-request", label: "Request", icon: "info" },
								{ id: "record-change", label: "Change", icon: "contracts" },
								...(item.kind === "job"
									? [
											{
												id: "record-files",
												label: "Files",
												icon: "drift" as const,
											},
										]
									: []),
								{ id: "record-decision", label: "Decision", icon: "acc_roles" },
							]}
						/>
					) : null
				}
				detail={
					sample ? (
						<SampleDetail change={sample} tagged={!disabled} />
					) : item ? (
						<RecordDetail item={item} />
					) : (
						<Detail icon="reviews" title="Request">
							{detail.isError ? (
								<LoadError
									title="Request detail unavailable or unauthorized"
									subject="this request"
									error={detail.error}
									message="Nothing is shown because it could not be read."
									inPanel
									onRetry={() => void detail.refetch()}
								/>
							) : record || (!disabled && list.isPending) ? (
								<LoadingSkeleton label="Loading the request…" />
							) : (
								<p className="muted">No request is open.</p>
							)}
						</Detail>
					)
				}
			/>
		</>
	);
}
