"use client";

import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useId, useState } from "react";
import { catalogApi } from "@/lib/api";
import type { Draft, Session, WorkflowRequest } from "@/lib/operations-api";
import { can, DECISION, DISABLED_MESSAGE, RecordResult, useRecordDraft } from "./records";

export function FormField({
	label,
	note,
	full = false,
	children,
}: {
	label: string;
	note?: ReactNode;
	full?: boolean;
	/** The control, given the id its label points at. */
	children: (id: string) => ReactNode;
}) {
	const id = useId();
	return (
		<div className={full ? "field full" : "field"}>
			<label htmlFor={id}>{label}</label>
			{children(id)}
			{note ? <small>{note}</small> : null}
		</div>
	);
}

/** The form of an access or metadata request: it saves a record and nothing else. */
export function DraftEditor({
	kind,
	session,
	onSaved,
	children,
}: {
	kind: "access" | "metadata";
	session: Session;
	onSaved?: (item: WorkflowRequest) => void;
	/** Fields above the record's own, inside the same form. */
	children?: ReactNode;
}) {
	const [namespace, setNamespace] = useState("");
	const [title, setTitle] = useState("");
	const [justification, setJustification] = useState("");
	const [dataset, setDataset] = useState("");
	const [scope, setScope] = useState<Draft["scope"]>("read");
	const [change, setChange] = useState("");
	const enabled = session.workflows_enabled === true;
	const catalog = useQuery({
		queryKey: ["access-datasets"],
		queryFn: () => catalogApi.list({ includeExample: false }),
		enabled,
	});
	const namespaces = (session.namespaces ?? []).filter((n) => can(session, `${kind}:submit`, n));
	const record = useRecordDraft({
		allowed: enabled && namespaces.includes(namespace),
		onSaved,
		draft: () => ({
			kind,
			namespace,
			title,
			justification,
			spec: {},
			assets: {},
			dataset: dataset || null,
			scope,
			proposed_change: change,
			intent: "create",
			placement_database: null,
		}),
	});
	return (
		<section aria-label={`${kind} draft`}>
			<fieldset
				disabled={!enabled}
				onChange={record.edited}
				className="form m-0 min-w-0 border-0 p-0"
				style={{ gridTemplateColumns: "minmax(0,1fr)" }}
			>
				{children}
				<FormField label="Namespace">
					{(id) => (
						<select
							id={id}
							value={namespace}
							onChange={(e) => {
								setNamespace(e.target.value);
								setDataset("");
							}}
						>
							<option value="">Select an authorized namespace</option>
							{namespaces.map((n) => (
								<option key={n}>{n}</option>
							))}
						</select>
					)}
				</FormField>
				<FormField label="Dataset">
					{(id) => (
						<select
							id={id}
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
					)}
				</FormField>
				{catalog.isError ? (
					<p role="alert" className="note">
						Catalog unavailable. No datasets are substituted.
					</p>
				) : null}
				{kind === "access" ? (
					<FormField
						label="Requested scope"
						note="A record has no end date. How long the access lasts is decided in the RBAC repository."
					>
						{(id) => (
							<select
								id={id}
								value={scope}
								onChange={(e) => setScope(e.target.value as Draft["scope"])}
							>
								<option value="read">Dataset read (request only)</option>
								<option value="metadata">Metadata (request only)</option>
							</select>
						)}
					</FormField>
				) : (
					<FormField label="Proposed metadata change">
						{(id) => (
							<textarea
								id={id}
								rows={5}
								placeholder="Which description, owner or column text should change, and to what"
								value={change}
								onChange={(e) => setChange(e.target.value)}
							/>
						)}
					</FormField>
				)}
				<FormField label="Title">
					{(id) => (
						<input
							id={id}
							value={title}
							maxLength={160}
							onChange={(e) => setTitle(e.target.value)}
						/>
					)}
				</FormField>
				<FormField label="Justification" note="Do not enter credentials or sensitive data.">
					{(id) => (
						<textarea
							id={id}
							rows={3}
							placeholder={
								kind === "access"
									? "What this access is needed for"
									: "Why this should change"
							}
							value={justification}
							maxLength={4000}
							onChange={(e) => setJustification(e.target.value)}
						/>
					)}
				</FormField>
				<div className="flex flex-wrap items-center gap-2.5">
					<button
						type="button"
						className="btn pri"
						disabled={!record.canSave}
						onClick={() => void record.save()}
					>
						Save record
					</button>
					{enabled && !namespace ? (
						<span className="muted">Choose a namespace to continue.</span>
					) : null}
				</div>
			</fieldset>
			<RecordResult message={record.message} saved={record.saved} />
			<p className="muted mt-2.5">{enabled ? DECISION[kind] : DISABLED_MESSAGE}</p>
		</section>
	);
}
