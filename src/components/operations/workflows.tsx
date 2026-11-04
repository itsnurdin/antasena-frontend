"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { API_URL, catalogApi } from "@/lib/api";
import {
	type Draft,
	type Kind,
	operationsApi,
	type Session,
	type WorkflowRequest,
} from "@/lib/operations-api";

import { GitReviewPanel } from "./integrations";

const inputClass = "w-full rounded border border-line bg-surface p-2 text-sm text-ink";
const buttonClass = "rounded border border-line bg-surface px-3 py-2 text-sm disabled:opacity-40";
function can(session: Session, action: string, namespace: string) {
	const grants = session.grants.length
		? session.grants
		: [{ permissions: session.permissions, namespaces: session.namespaces }];
	return grants.some((g) => g.permissions.includes(action) && g.namespaces.includes(namespace));
}
function jsonObject(text: string): Record<string, unknown> {
	const parsed: unknown = JSON.parse(text);
	if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
		throw new Error("Expected a JSON object");
	return parsed as Record<string, unknown>;
}
function jsonAssets(text: string): Record<string, string> {
	const value = jsonObject(text);
	if (Object.values(value).some((v) => typeof v !== "string"))
		throw new Error("Every asset must contain text");
	return value as Record<string, string>;
}

export function DraftEditor({
	kind,
	session,
	initial,
	onSaved,
}: {
	kind: Kind;
	session: Session;
	initial?: WorkflowRequest;
	onSaved?: (item: WorkflowRequest) => void;
}) {
	const [namespace, setNamespace] = useState(initial?.namespace ?? "");
	const [title, setTitle] = useState(initial?.body.title ?? "");
	const [justification, setJustification] = useState(initial?.body.justification ?? "");
	const [name, setName] = useState(String(initial?.body.spec.name ?? ""));
	const [placement, setPlacement] = useState(initial?.body.placement_database ?? "");
	const [windowSize, setWindowSize] = useState("");
	const [owner, setOwner] = useState(String(initial?.body.spec.owner ?? ""));
	const [sourceJob, setSourceJob] = useState("");
	const [taskVersion, setTaskVersion] = useState("");
	const [task, setTask] = useState("");
	const [config, setConfig] = useState("{}");
	const [assets, setAssets] = useState(JSON.stringify(initial?.body.assets ?? {}, null, 2));
	const [start, setStart] = useState("");
	const [interval, setInterval] = useState("");
	const [advanced, setAdvanced] = useState(
		initial ? JSON.stringify(initial.body.spec, null, 2) : "",
	);
	const [dataset, setDataset] = useState(initial?.body.dataset ?? "");
	const [scope, setScope] = useState<"read" | "metadata">(initial?.body.scope ?? "read");
	const [change, setChange] = useState(initial?.body.proposed_change ?? "");
	const [intent, setIntent] = useState<"create" | "modify">(initial?.body.intent ?? "create");
	const [days, setDays] = useState(initial?.body.valid_for_days ?? 7);
	const [saved, setSaved] = useState(initial);
	const [message, setMessage] = useState("");
	const [preview, setPreview] = useState(initial?.body.validation ?? null);
	const [busy, setBusy] = useState(false);
	const schemas = useQuery({
		queryKey: ["job-schemas"],
		queryFn: operationsApi.schemas,
		enabled: kind === "job",
	});
	const catalog = useQuery({
		queryKey: ["access-datasets"],
		queryFn: () => catalogApi.list({ includeExample: false }),
		enabled: kind !== "job",
	});
	const namespaces = (
		kind === "job" ? (schemas.data?.namespaces ?? []) : session.namespaces
	).filter((n) => can(session, `${kind}:submit`, n));
	function draft(): Draft {
		const spec = advanced.trim()
			? jsonObject(advanced)
			: {
					version: 3,
					name,
					owner,
					schedule: { start_date: start, interval },
					behavior: { depends_on_past: false },
					task: {
						name: task,
						version: taskVersion,
						config: jsonObject(config),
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
			valid_for_days: days,
			revision: saved?.revision,
			placement_database: kind === "job" ? placement : null,
		};
	}
	async function run(action: "validate" | "save") {
		setBusy(true);
		setMessage("");
		try {
			if (action === "validate") setPreview(await operationsApi.validateJob(draft()));
			else {
				const result = await operationsApi.save(draft(), saved?.id);
				setSaved(result);
				setPreview(result.body.validation);
				onSaved?.(result);
				setMessage(
					"Draft saved. Submit it from Change requests. No upstream changes were applied.",
				);
			}
		} catch (error) {
			setMessage(error instanceof Error ? error.message : "Operation failed");
		} finally {
			setBusy(false);
		}
	}
	return (
		<section className="space-y-4" aria-label={`${kind} draft`}>
			<p className="rounded border border-line p-3 text-sm">
				Records only. Submission and approval never create jobs, change metadata, or grant
				access. Do not enter credentials or sensitive data.
			</p>
			{!session.workflows_enabled && (
				<p role="alert">Workflow record submission is disabled by the operator.</p>
			)}
			{schemas.isError && kind === "job" && (
				<p role="alert">Morax job schemas unavailable or unauthorized.</p>
			)}
			{catalog.isError && kind !== "job" && (
				<p role="alert">Catalog unavailable. No datasets are substituted.</p>
			)}
			<div className="grid gap-3 md:grid-cols-2">
				<label>
					Namespace
					<select
						className={inputClass}
						value={namespace}
						onChange={(e) => setNamespace(e.target.value)}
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
			<label className="block">
				Request validity in days (not a grant duration)
				<input
					type="number"
					min={1}
					max={30}
					className={inputClass}
					value={days}
					onChange={(e) => setDays(Number(e.target.value))}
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
								setNamespace(source.namespace);
								setPlacement(source.placement_database);
								setAdvanced(JSON.stringify(source.spec, null, 2));
								setAssets(JSON.stringify(source.assets, null, 2));
								setIntent("modify");
							} catch (error) {
								setMessage(
									error instanceof Error ? error.message : "Source unavailable",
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
							className={inputClass}
							value={placement}
							onChange={(e) => setPlacement(e.target.value)}
						>
							<option value="">Select a source-defined database</option>
							{(schemas.data?.databases[namespace] ?? []).map((db) => (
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
						Tasks and validation schemas come from the configured Morax checkout. For
						modifications, enter the complete existing job specification in the advanced
						editor; the server binds it to the current source revision.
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
					<details open={Boolean(initial)}>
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
								onChange={(e) => setScope(e.target.value as "read" | "metadata")}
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
						disabled={busy || !session.workflows_enabled || !namespace}
						onClick={() => run("validate")}
					>
						Validate and preview YAML
					</button>
				)}
				<button
					type="button"
					className={buttonClass}
					disabled={
						busy ||
						!session.workflows_enabled ||
						!namespace ||
						!can(session, `${kind}:submit`, namespace)
					}
					onClick={() => run("save")}
				>
					Save draft
				</button>
			</div>
			{message && <output className="whitespace-pre-wrap">{message}</output>}
			{saved && (
				<p>
					Request {saved.id} · revision {saved.revision} · {saved.status}
				</p>
			)}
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
					<pre className="max-h-96 overflow-auto border border-line p-3 text-xs">
						{preview.yaml}
					</pre>
					{preview.diff && (
						<details>
							<summary>Proposed file changes</summary>
							<pre className="max-h-96 overflow-auto border border-line p-3 text-xs">
								{preview.diff}
							</pre>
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
			<h1 className="text-2xl font-semibold">
				{kind === "job"
					? "Create or modify job draft"
					: kind === "access"
						? "Request dataset access"
						: "Propose metadata change"}
			</h1>
			{session.isError && <p role="alert">Session unavailable. Sign in again.</p>}
			{session.data && <DraftEditor kind={kind} session={session.data} />}
		</div>
	);
}

export function ReviewsPage({ requestId }: { requestId?: string } = {}) {
	const client = useQueryClient();
	const session = useQuery({ queryKey: ["session"], queryFn: operationsApi.session });
	const list = useQuery({ queryKey: ["requests"], queryFn: operationsApi.list });
	const [selected, setSelected] = useState(requestId ?? "");
	const detail = useQuery({
		queryKey: ["request", selected],
		queryFn: () => operationsApi.detail(selected),
		enabled: Boolean(selected),
	});
	const [reason, setReason] = useState("");
	const [message, setMessage] = useState("");
	const [busy, setBusy] = useState(false);
	async function transition(action: "submit" | "approve" | "reject") {
		if (!detail.data) return;
		setBusy(true);
		setMessage("");
		try {
			await operationsApi.transition(detail.data, action, reason);
			await client.invalidateQueries({ queryKey: ["requests"] });
			await detail.refetch();
		} catch (error) {
			setMessage(error instanceof Error ? error.message : "Decision failed");
		} finally {
			setBusy(false);
		}
	}
	const item = detail.data;
	return (
		<div className="space-y-4">
			<h1 className="text-2xl font-semibold">Change requests</h1>
			<p>
				Draft → pending review → approved or rejected. Approval records a decision only;
				execution is disabled.
			</p>
			{list.isPending && <output>Loading requests…</output>}
			{list.isError && <p role="alert">Requests unavailable or unauthorized.</p>}
			{list.data?.total === 0 && <p>No requests visible to your current policy.</p>}
			{list.data && list.data.total > list.data.items.length && (
				<p>Showing the most recent 100 requests.</p>
			)}
			<ul className="space-y-2">
				{list.data?.items.map((r) => (
					<li key={r.id}>
						<button
							type="button"
							className={`${buttonClass} w-full text-left`}
							onClick={() => {
								setSelected(r.id);
								setReason("");
								setMessage("");
							}}
						>
							{r.body.title} · {r.kind} · {r.namespace} · {r.status}
						</button>
					</li>
				))}
			</ul>
			{detail.isError && <p role="alert">Request detail unavailable or unauthorized.</p>}
			{item && session.data && (
				<section
					className="space-y-3 rounded border border-line p-4"
					aria-label="Request review"
				>
					<h2 className="text-lg font-semibold">{item.body.title}</h2>
					<p>
						{item.id} · revision {item.revision} · {item.status}
					</p>
					<p>
						Expires: {new Date(item.expires * 1000).toLocaleString()} · source binding{" "}
						{item.body.binding_hash}
					</p>
					<p>{item.body.justification}</p>
					<pre className="max-h-96 overflow-auto text-xs">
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
					</pre>
					{item.kind === "job" && (
						<details open>
							<summary>Proposed YAML and asset changes</summary>
							<pre className="max-h-96 overflow-auto border border-line p-3 text-xs">
								{item.body.validation?.diff ??
									JSON.stringify(item.body.assets, null, 2)}
							</pre>
						</details>
					)}
					{item.status === "draft" && item.actor === session.data.subject && (
						<DraftEditor
							key={`${item.id}-${item.revision}`}
							initial={item}
							kind={item.kind}
							session={session.data}
							onSaved={() => {
								detail.refetch();
								list.refetch();
							}}
						/>
					)}
					<label className="block">
						Decision or submission reason
						<textarea
							className={inputClass}
							value={reason}
							onChange={(e) => setReason(e.target.value)}
							maxLength={2000}
						/>
					</label>
					<div className="flex flex-wrap gap-2">
						{(["submit", "approve", "reject"] as const).map((action) => {
							const submit = action === "submit";
							const eligible = submit
								? item.status === "draft" && item.actor === session.data?.subject
								: item.status === "pending" && item.actor !== session.data?.subject;
							return (
								<button
									key={action}
									type="button"
									className={buttonClass}
									disabled={
										busy ||
										!session.data?.workflows_enabled ||
										reason.trim().length < 10 ||
										!eligible ||
										!can(
											session.data,
											`${item.kind}:${submit ? "submit" : "review"}`,
											item.namespace,
										)
									}
									onClick={() => transition(action)}
								>
									{action === "submit"
										? "Submit for review"
										: action === "approve"
											? "Approve record only"
											: "Reject"}
								</button>
							);
						})}
					</div>
					{message && <p role="alert">{message}</p>}
					{item.kind === "job" && item.status === "approved" && (
						<GitReviewPanel id={item.id} enabled={session.data.workflows_enabled} />
					)}
					<h3 className="font-semibold">Audit history</h3>
					<ol>
						{item.history?.map((e) => (
							<li key={e.seq}>
								{new Date(e.at * 1000).toLocaleString()} · {e.action} · {e.actor}
								<pre className="overflow-auto text-xs">{e.details}</pre>
							</li>
						))}
					</ol>
				</section>
			)}
		</div>
	);
}

export function AuditPage() {
	const query = useQuery({ queryKey: ["audit"], queryFn: operationsApi.audit });
	return (
		<section className="space-y-3">
			<h1 className="text-2xl font-semibold">Audit log</h1>
			<p>
				Namespace-scoped operational events. Central retention and archive are separate
				deployment requirements.
			</p>
			<a className="underline" href={`${API_URL}/api/v1/workflows/audit/export`}>
				Export first 1000 events (NDJSON; API cursor supports continuation)
			</a>
			{query.isError && <p role="alert">Audit records unavailable or unauthorized.</p>}
			{query.isPending && <output>Loading audit records…</output>}
			{query.data?.items.length === 0 && <p>No visible namespace events.</p>}
			<ol>
				{query.data?.items.map((e) => (
					<li className="break-words border-b border-line py-2 text-sm" key={e.seq}>
						{new Date(e.at * 1000).toLocaleString()} · {e.actor} · {e.action} ·{" "}
						{e.namespace} · {e.resource}
					</li>
				))}
			</ol>
		</section>
	);
}

export function PolicyPage() {
	const session = useQuery({ queryKey: ["session"], queryFn: operationsApi.session });
	return (
		<section className="space-y-3">
			<h1 className="text-2xl font-semibold">My roles & permissions</h1>
			<p>
				Effective application policy only. These are not actual database, storage or BI
				grants.
			</p>
			{session.isError && <p role="alert">Policy unavailable.</p>}
			{session.data && (
				<>
					<p>Policy revision: {session.data.policy_version}</p>
					<pre className="overflow-auto border border-line p-3 text-sm">
						{JSON.stringify(
							session.data.grants.length
								? session.data.grants
								: {
										permissions: session.data.permissions,
										namespaces: session.data.namespaces,
									},
							null,
							2,
						)}
					</pre>
				</>
			)}
		</section>
	);
}
