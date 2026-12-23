"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Tag } from "@/components/catalog/badges";
import { DataTable } from "@/components/ui/data-table";
import { EpochTime } from "@/components/ui/epoch-time";
import { LoadError } from "@/components/ui/load-error";
import { PageTitle } from "@/components/ui/page-title";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { catalogApi } from "@/lib/api";
import {
	type Draft,
	type Kind,
	operationsApi,
	type Session,
	type Validation,
	type WorkflowRequest,
} from "@/lib/operations-api";

/** The backend answers 404 for every workflow route while the operator has them switched off. */
const DISABLED_MESSAGE = "Workflow records are disabled by the operator.";
const inputClass = "field w-full";
const buttonClass = "btn";
/** Application policy from /me: the permission is held and the namespace is one of the person's. */
function can(session: Session, action: string, namespace: string) {
	return (
		(session.permissions ?? []).includes(action) &&
		(session.namespaces ?? []).includes(namespace)
	);
}
/** `field` names the box to correct: a form with three JSON boxes cannot just say "invalid". */
function jsonObject(text: string, field: string): Record<string, unknown> {
	let parsed: unknown;
	try {
		parsed = JSON.parse(text);
	} catch (error) {
		throw new Error(`${field} is not valid JSON: ${(error as Error).message}`);
	}
	if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
		throw new Error(`${field} must be a JSON object, such as {"key": "value"}`);
	return parsed as Record<string, unknown>;
}
function jsonAssets(text: string): Record<string, string> {
	const value = jsonObject(text, "Assets");
	if (Object.values(value).some((v) => typeof v !== "string"))
		throw new Error("Every asset must contain text");
	return value as Record<string, string>;
}

/** What to do instead, while records are switched off. */
const NEXT_STEP: Record<Kind, string> = {
	job: "To add or change a job, open a merge request in Morax. A maintainer reviews and merges it there.",
	metadata:
		"To change metadata, open a merge request in Morax. A maintainer reviews and merges it there.",
	access: "Access is decided in the RBAC repository, so ask for it there.",
};

function DisabledNotice({ children }: { children: ReactNode }) {
	return (
		<div className="max-w-xl space-y-2 card p-5">
			<p role="alert" className="font-semibold">
				{DISABLED_MESSAGE}
			</p>
			<p className="text-sm text-muted">{children}</p>
			<Link href="/catalog" className="inline-block text-sm link">
				Browse the data catalog
			</Link>
		</div>
	);
}

export function DraftEditor({
	kind,
	session,
	onSaved,
}: {
	kind: Kind;
	session: Session;
	onSaved?: (item: WorkflowRequest) => void;
}) {
	const [namespace, setNamespace] = useState("");
	const [title, setTitle] = useState("");
	const [justification, setJustification] = useState("");
	const [name, setName] = useState("");
	const [placement, setPlacement] = useState("");
	const [windowSize, setWindowSize] = useState("");
	const [owner, setOwner] = useState("");
	const [sourceJob, setSourceJob] = useState("");
	const [taskVersion, setTaskVersion] = useState("");
	const [task, setTask] = useState("");
	const [config, setConfig] = useState("{}");
	const [assets, setAssets] = useState("{}");
	const [start, setStart] = useState("");
	const [interval, setInterval] = useState("");
	const [advanced, setAdvanced] = useState("");
	const [dataset, setDataset] = useState("");
	const [scope, setScope] = useState<"read" | "metadata">("read");
	const [change, setChange] = useState("");
	const [intent, setIntent] = useState<"create" | "modify">("create");
	const [saved, setSaved] = useState<WorkflowRequest | null>(null);
	const [message, setMessage] = useState("");
	const [preview, setPreview] = useState<Validation | null>(null);
	const [busy, setBusy] = useState(false);
	/** Something is typed that no record holds yet. */
	const [dirty, setDirty] = useState(false);
	const edits = useRef(0);
	/** A result describes the draft it was given, so any edit withdraws it. */
	function edited() {
		edits.current += 1;
		setDirty(true);
		setPreview(null);
		setSaved(null);
		setMessage("");
	}
	useEffect(() => {
		if (!dirty) return;
		const warn = (event: BeforeUnloadEvent) => event.preventDefault();
		window.addEventListener("beforeunload", warn);
		return () => window.removeEventListener("beforeunload", warn);
	}, [dirty]);
	const schemas = useQuery({
		queryKey: ["job-schemas"],
		queryFn: operationsApi.schemas,
		enabled: kind === "job" && session.workflows_enabled,
	});
	const catalog = useQuery({
		queryKey: ["access-datasets"],
		queryFn: () => catalogApi.list({ includeExample: false }),
		enabled: kind !== "job",
	});
	const namespaces = (
		kind === "job" ? (schemas.data?.namespaces ?? []) : (session.namespaces ?? [])
	).filter((n) => can(session, `${kind}:submit`, n));
	const namespaceAllowed = namespaces.includes(namespace) && (kind !== "job" || !schemas.isError);
	function draft(): Draft {
		const spec = advanced.trim()
			? jsonObject(advanced, "Complete job JSON")
			: {
					version: 3,
					name,
					owner,
					schedule: { start_date: start, interval },
					behavior: { depends_on_past: false },
					task: {
						name: task,
						version: taskVersion,
						config: jsonObject(config, "Task config"),
						window: { size: windowSize },
					},
				};
		return {
			kind,
			namespace,
			title,
			justification,
			spec: kind === "job" ? spec : {},
			assets: kind === "job" ? jsonAssets(assets) : {},
			dataset: dataset || null,
			scope,
			proposed_change: change,
			intent,
			placement_database: kind === "job" ? placement || null : null,
		};
	}
	async function run(action: "validate" | "save") {
		if (!session.workflows_enabled || !namespaceAllowed) return;
		setBusy(true);
		setMessage("");
		const sent = edits.current;
		try {
			if (action === "validate") {
				const result = await operationsApi.validateJob(draft());
				if (edits.current === sent) setPreview(result);
			} else {
				const result = await operationsApi.save(draft());
				onSaved?.(result);
				if (edits.current === sent) {
					setSaved(result);
					setPreview(result.body.validation);
					setDirty(false);
					setMessage("Record saved. No upstream change was made.");
				} else {
					setMessage(
						"Record saved without your latest edits. Save again to record them.",
					);
				}
			}
		} catch (error) {
			setMessage(error instanceof Error ? error.message : "Operation failed");
		} finally {
			setBusy(false);
		}
	}
	return (
		<section className="space-y-4" aria-label={`${kind} draft`}>
			{!session.workflows_enabled && (
				<p role="alert" className="rounded-md bg-warn-soft p-3 text-sm text-warn">
					{DISABLED_MESSAGE}
				</p>
			)}
			<p className="text-sm text-muted">Do not enter credentials or sensitive data.</p>
			{schemas.isError && kind === "job" && (
				<p role="alert">Morax job schemas unavailable or unauthorized.</p>
			)}
			{catalog.isError && kind !== "job" && (
				<p role="alert">Catalog unavailable. No datasets are substituted.</p>
			)}
			<fieldset
				disabled={!session.workflows_enabled}
				onChange={edited}
				className="m-0 min-w-0 space-y-4 border-0 p-0 disabled:opacity-60"
			>
				<div className="grid gap-3 md:grid-cols-2">
					<label>
						Namespace
						<select
							aria-label="Namespace"
							className={inputClass}
							value={namespace}
							onChange={(e) => {
								setNamespace(e.target.value);
								setPlacement("");
								setDataset("");
							}}
						>
							<option value="">Select an authorized namespace</option>
							{namespaces.map((n) => (
								<option key={n}>{n}</option>
							))}
						</select>
					</label>
					<label>
						Title
						<input
							className={inputClass}
							value={title}
							maxLength={160}
							onChange={(e) => setTitle(e.target.value)}
						/>
					</label>
				</div>
				<label className="block">
					Justification
					<textarea
						className={inputClass}
						value={justification}
						maxLength={4000}
						onChange={(e) => setJustification(e.target.value)}
					/>
				</label>

				{kind === "job" ? (
					<>
						<label className="block">
							Existing job ID (for modification)
							<input
								className={inputClass}
								value={sourceJob}
								onChange={(e) => setSourceJob(e.target.value)}
							/>
						</label>
						<button
							type="button"
							className={buttonClass}
							disabled={!sourceJob || busy}
							onClick={async () => {
								setBusy(true);
								setMessage("");
								try {
									const source = await operationsApi.jobSource(sourceJob);
									edited();
									setNamespace(source.namespace);
									setPlacement(source.placement_database);
									setAdvanced(JSON.stringify(source.spec, null, 2));
									setAssets(JSON.stringify(source.assets, null, 2));
									setIntent("modify");
								} catch (error) {
									setMessage(
										error instanceof Error
											? error.message
											: "Source unavailable",
									);
								} finally {
									setBusy(false);
								}
							}}
						>
							Load authorized Morax job
						</button>

						<label className="block">
							Change type
							<select
								className={inputClass}
								value={intent}
								onChange={(e) => setIntent(e.target.value as "create" | "modify")}
							>
								<option value="create">New job</option>
								<option value="modify">Modify existing job</option>
							</select>
						</label>
						<label className="block">
							Database folder
							<select
								aria-label="Database folder"
								className={inputClass}
								value={placement}
								onChange={(e) => setPlacement(e.target.value)}
							>
								<option value="">Select a source-defined database</option>
								{(namespaceAllowed
									? (schemas.data?.databases[namespace] ?? [])
									: []
								).map((db) => (
									<option key={db}>{db}</option>
								))}
							</select>
						</label>
						<label className="block">
							Window size
							<input
								className={inputClass}
								value={windowSize}
								onChange={(e) => setWindowSize(e.target.value)}
								placeholder="Enter a Morax window, e.g. 1d"
							/>
						</label>
						<p className="text-sm text-muted">
							Tasks and validation schemas come from the configured Morax checkout.
							For modifications, enter the complete existing job specification in the
							advanced editor; the server binds it to the current source revision.
						</p>
						<div className="grid gap-3 md:grid-cols-2">
							<label>
								Job name
								<input
									className={inputClass}
									value={name}
									onChange={(e) => setName(e.target.value)}
									placeholder="namespace.slug or database.table"
								/>
							</label>
							<label>
								Owner
								<input
									className={inputClass}
									value={owner}
									onChange={(e) => setOwner(e.target.value)}
								/>
							</label>
							<label>
								Start date
								<input
									type="date"
									className={inputClass}
									value={start}
									onChange={(e) => setStart(e.target.value)}
								/>
							</label>
							<label>
								Cron interval
								<input
									className={inputClass}
									value={interval}
									onChange={(e) => setInterval(e.target.value)}
								/>
							</label>
							<label>
								Task type
								<select
									className={inputClass}
									value={task}
									onChange={(e) => setTask(e.target.value)}
								>
									<option value="">Select a source-defined task</option>
									{Object.keys(schemas.data?.tasks ?? {}).map((t) => (
										<option key={t}>{t}</option>
									))}
								</select>
							</label>
						</div>
						<label className="block">
							Task version
							<input
								className={inputClass}
								value={taskVersion}
								onChange={(e) => setTaskVersion(e.target.value)}
							/>
						</label>
						{task && (
							<p className="text-sm">
								Required config:{" "}
								{schemas.data?.tasks[task]?.required?.join(", ") || "See schema"}
							</p>
						)}
						<label className="block">
							Task config (JSON; credentials must be secret references)
							<textarea
								rows={5}
								className={`${inputClass} font-mono`}
								value={config}
								onChange={(e) => setConfig(e.target.value)}
							/>
						</label>
						<label className="block">
							Assets (JSON map of flat filename to text)
							<textarea
								rows={5}
								className={`${inputClass} font-mono`}
								value={assets}
								onChange={(e) => setAssets(e.target.value)}
							/>
						</label>
						<details>
							<summary>
								Advanced complete job JSON (overrides guided fields; includes
								dependencies and hooks)
							</summary>
							<textarea
								aria-label="Complete job JSON"
								rows={14}
								className={`${inputClass} font-mono`}
								value={advanced}
								onChange={(e) => setAdvanced(e.target.value)}
							/>
						</details>
					</>
				) : (
					<>
						<label className="block">
							Dataset
							<select
								className={inputClass}
								value={dataset}
								onChange={(e) => setDataset(e.target.value)}
							>
								<option value="">Select a catalog dataset</option>
								{(catalog.data ?? [])
									.filter((t) => t.namespace === namespace)
									.map((t) => (
										<option key={t.id} value={t.id}>
											{t.id}
										</option>
									))}
							</select>
						</label>
						{kind === "access" ? (
							<label className="block">
								Requested scope
								<select
									className={inputClass}
									value={scope}
									onChange={(e) =>
										setScope(e.target.value as "read" | "metadata")
									}
								>
									<option value="read">Dataset read (request only)</option>
									<option value="metadata">Metadata (request only)</option>
								</select>
							</label>
						) : (
							<label className="block">
								Proposed metadata change
								<textarea
									rows={6}
									className={inputClass}
									value={change}
									onChange={(e) => setChange(e.target.value)}
								/>
							</label>
						)}
					</>
				)}
				<div className="flex flex-wrap gap-2">
					{kind === "job" && (
						<button
							type="button"
							className={buttonClass}
							disabled={busy || !session.workflows_enabled || !namespaceAllowed}
							onClick={() => run("validate")}
						>
							Validate and preview YAML
						</button>
					)}
					<button
						type="button"
						className="btn btn-primary"
						disabled={
							busy ||
							!session.workflows_enabled ||
							!namespaceAllowed ||
							saved !== null
						}
						onClick={() => run("save")}
					>
						Save record
					</button>
				</div>
				{session.workflows_enabled && !namespace ? (
					<p className="text-xs text-muted">Choose a namespace to continue.</p>
				) : null}
				{message && <output className="block whitespace-pre-wrap">{message}</output>}
				{saved && (
					<p>
						Record {saved.id} · {saved.status} · Applied: {saved.applied ? "yes" : "no"}{" "}
						· Execution: {saved.execution} ·{" "}
						<Link href="/changes" className="link">
							See all requests
						</Link>
					</p>
				)}
			</fieldset>
			{preview && (
				<section aria-label="Validation results">
					<p>
						{preview.valid
							? "Schema checks passed; execution is not authorized."
							: "Validation failed"}
					</p>
					<ul>
						{preview.errors.map((error) => (
							<li key={error}>{error}</li>
						))}
					</ul>
					<ScrollArea
						as="pre"
						label="Generated text"
						className="max-h-96 rounded-md border border-line p-3 text-xs"
					>
						{preview.yaml}
					</ScrollArea>
					{preview.diff && (
						<details>
							<summary>Proposed file changes</summary>
							<ScrollArea
								as="pre"
								label="Generated text"
								className="max-h-96 rounded-md border border-line p-3 text-xs"
							>
								{preview.diff}
							</ScrollArea>
						</details>
					)}
					{preview.warnings.map((w) => (
						<p key={w}>{w}</p>
					))}
				</section>
			)}
		</section>
	);
}

export function WorkflowPage({ kind }: { kind: Kind }) {
	const session = useQuery({ queryKey: ["session"], queryFn: operationsApi.session });
	return (
		<div className="space-y-4">
			<PageTitle
				title={
					kind === "job"
						? "Record a job request"
						: kind === "access"
							? "Record a dataset access request"
							: "Record a metadata change proposal"
				}
			/>
			<div className="max-w-4xl space-y-4">
				{session.isError && <p role="alert">Session unavailable. Sign in again.</p>}
				{session.data?.workflows_enabled === false ? (
					<DisabledNotice>{NEXT_STEP[kind]}</DisabledNotice>
				) : (
					<DecisionNote kind={kind} />
				)}
				{session.data && session.data.workflows_enabled !== false && (
					<div className="card p-5">
						<DraftEditor kind={kind} session={session.data} />
					</div>
				)}
			</div>
		</div>
	);
}

/** Where the real decision for a record happens. Antasena only keeps the record (IP-2). */
export function DecisionNote({ kind }: { kind: Kind }) {
	return (
		<p className="notice">
			{kind === "access"
				? "This is a record only. Access is decided in the RBAC repository, not here, and nothing is granted by this page."
				: "This is a record only. The real approval is the merge request in Morax: a maintainer reviews and merges it there. Nothing is changed by this page."}
		</p>
	);
}

export function ReviewsPage() {
	const session = useQuery({ queryKey: ["session"], queryFn: operationsApi.session });
	const disabled = session.data?.workflows_enabled === false;
	const list = useInfiniteQuery({
		queryKey: ["requests"],
		queryFn: ({ pageParam }) => operationsApi.list(pageParam),
		initialPageParam: 0,
		getNextPageParam: (last, pages) => {
			const loaded = pages.reduce((count, page) => count + page.items.length, 0);
			return last.items.length > 0 && loaded < last.total ? loaded : undefined;
		},
		enabled: !disabled,
	});
	const [selected, setSelected] = useState("");
	const detail = useQuery({
		queryKey: ["request", selected],
		queryFn: () => operationsApi.detail(selected),
		enabled: Boolean(selected),
	});
	// A failed refresh (e.g. authorization withdrawn) hides what was shown; only a failed
	// "load older" keeps the pages already loaded. Offsets shift if a record is created
	// between loads, so each record is shown once.
	const listFailed = list.isError && !list.isFetchNextPageError;
	const pages = listFailed ? undefined : list.data?.pages;
	const records = pages
		? {
				items: [
					...new Map(
						pages.flatMap((page) => page.items).map((record) => [record.id, record]),
					).values(),
				],
				total: pages[pages.length - 1].total,
			}
		: undefined;
	const item =
		!detail.isError && records?.items.some((record) => record.id === selected)
			? detail.data
			: undefined;
	if (disabled)
		return (
			<div className="space-y-4">
				<PageTitle title="Change requests" />
				<DisabledNotice>
					No requests are recorded while this is off. Job and metadata changes are
					reviewed as merge requests in Morax, and access in the RBAC repository.
				</DisabledNotice>
			</div>
		);
	return (
		<div className="space-y-4">
			<PageTitle title="Change requests">
				<p>
					Requests are kept here as records. Nothing is approved, rejected, applied or
					granted from this page.
				</p>
			</PageTitle>
			{list.isPending && <LoadingSkeleton label="Loading requests…" />}
			{listFailed && (
				<LoadError
					title="Requests unavailable or unauthorized"
					subject="these requests"
					error={list.error}
					message="Nothing is shown because it could not be read."
					onRetry={() => void list.refetch()}
				/>
			)}
			{records?.total === 0 && <p>No requests visible to your current policy.</p>}
			{records && records.items.length > 0 && (
				<DataTable label="Recorded requests">
					<thead>
						<tr>
							<th scope="col">Request</th>
							<th scope="col">Kind</th>
							<th scope="col">Namespace</th>
							<th scope="col">Requested by</th>
							<th scope="col">Status</th>
							<th scope="col">Recorded</th>
						</tr>
					</thead>
					<tbody>
						{records.items.map((r) => (
							<tr key={r.id}>
								<td>
									<button
										type="button"
										aria-expanded={r.id === selected}
										className="link text-left font-medium"
										onClick={() => setSelected(r.id)}
									>
										{r.body.title}
									</button>
								</td>
								<td className="text-muted">{r.kind}</td>
								<td className="text-muted">{r.namespace}</td>
								<td className="text-muted">{r.actor}</td>
								<td>
									<Tag>{r.status}</Tag>
								</td>
								<td className="whitespace-nowrap text-muted tabular-nums">
									<EpochTime seconds={r.created_at} />
								</td>
							</tr>
						))}
					</tbody>
				</DataTable>
			)}
			{records && records.total > 0 && (
				<p className="text-xs text-muted">
					Showing {records.items.length} of {records.total} requests, newest first.
				</p>
			)}
			{list.isFetchNextPageError && <p role="alert">Older requests could not be loaded.</p>}
			{list.hasNextPage && (
				<button
					type="button"
					className={buttonClass}
					disabled={list.isFetchingNextPage}
					onClick={() => void list.fetchNextPage()}
				>
					{list.isFetchingNextPage ? "Loading older requests…" : "Load older requests"}
				</button>
			)}
			{detail.isError && (
				<LoadError
					title="Request detail unavailable or unauthorized"
					subject="this request"
					error={detail.error}
					message="Nothing is shown because it could not be read."
					onRetry={() => void detail.refetch()}
				/>
			)}
			{item && (
				<section className="space-y-3 card p-5" aria-label="Request record">
					<h2>{item.body.title}</h2>
					<DecisionNote kind={item.kind} />
					<p>
						{item.id} · {item.status} · recorded <EpochTime seconds={item.created_at} />
					</p>
					<p>
						Applied: {item.applied ? "yes" : "no"} · Execution: {item.execution}
					</p>
					{item.note && <p className="text-sm">{item.note}</p>}
					<p>{item.body.justification}</p>
					<ScrollArea as="pre" label="Requested change" className="max-h-96 text-xs">
						{item.kind === "job"
							? item.body.validation?.yaml
							: JSON.stringify(
									{
										dataset: item.body.dataset,
										scope: item.body.scope,
										proposed_change: item.body.proposed_change,
									},
									null,
									2,
								)}
					</ScrollArea>
					{item.kind === "job" && (
						<details open>
							<summary>Proposed YAML and asset changes</summary>
							<ScrollArea
								as="pre"
								label="Generated text"
								className="max-h-96 rounded-md border border-line p-3 text-xs"
							>
								{item.body.validation?.diff ??
									JSON.stringify(item.body.assets, null, 2)}
							</ScrollArea>
						</details>
					)}
				</section>
			)}
		</div>
	);
}
export function AuditPage() {
	const session = useQuery({ queryKey: ["session"], queryFn: operationsApi.session });
	const disabled = session.data?.workflows_enabled === false;
	const query = useInfiniteQuery({
		queryKey: ["audit"],
		queryFn: ({ pageParam }) => operationsApi.audit(pageParam),
		initialPageParam: undefined as number | undefined,
		getNextPageParam: (last) => last.before ?? undefined,
		enabled: !disabled,
	});
	// As for requests: a failed refresh hides events; a failed "load older" keeps them.
	const auditFailed = query.isError && !query.isFetchNextPageError;
	const events = auditFailed ? undefined : query.data?.pages.flatMap((page) => page.items);
	if (disabled)
		return (
			<section className="space-y-4">
				<PageTitle title="Audit log" />
				<DisabledNotice>
					There are no record events to show while this is off.
				</DisabledNotice>
			</section>
		);
	return (
		<section className="space-y-4">
			<PageTitle title="Audit log">
				<p>
					Namespace-scoped operational events, newest first. Central retention and archive
					are separate deployment requirements.
				</p>
			</PageTitle>
			{auditFailed && (
				<LoadError
					title="Audit records unavailable or unauthorized"
					subject="the audit log"
					error={query.error}
					message="Nothing is shown because it could not be read."
					onRetry={() => void query.refetch()}
				/>
			)}
			{query.isPending && <LoadingSkeleton label="Loading audit records…" />}
			{events?.length === 0 && <p>No visible namespace events.</p>}
			{events && events.length > 0 && (
				<DataTable label="Audit events, newest first">
					<thead>
						<tr>
							<th scope="col">Time</th>
							<th scope="col">Actor</th>
							<th scope="col">Action</th>
							<th scope="col">Namespace</th>
							<th scope="col">Resource</th>
						</tr>
					</thead>
					<tbody>
						{events.map((e) => (
							<tr key={e.seq}>
								<td className="whitespace-nowrap text-muted tabular-nums">
									<EpochTime seconds={e.at} />
								</td>
								<td>{e.actor}</td>
								<td>{e.action}</td>
								<td className="text-muted">{e.namespace}</td>
								<td className="break-all">{e.resource}</td>
							</tr>
						))}
					</tbody>
				</DataTable>
			)}
			{query.isFetchNextPageError && <p role="alert">Older events could not be loaded.</p>}
			{query.hasNextPage && (
				<button
					type="button"
					className={buttonClass}
					disabled={query.isFetchingNextPage}
					onClick={() => void query.fetchNextPage()}
				>
					{query.isFetchingNextPage ? "Loading older events…" : "Load older events"}
				</button>
			)}
		</section>
	);
}
