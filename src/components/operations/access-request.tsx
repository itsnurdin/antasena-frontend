"use client";

import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { PageHead } from "@/components/portal/page-head";
import { SampleTag, Tag } from "@/components/portal/tag";
import { sampleOnly, toast } from "@/components/portal/toast";
import { LoadError } from "@/components/ui/load-error";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { SAMPLE_ACCESS_REQUESTS } from "@/lib/sample/operations";
import { DraftEditor, FormField } from "./record-form";
import { DISABLED_MESSAGE, NEXT_STEP, useRecords, useSessionQuery } from "./records";

/** Each system with the example its resource field shows. */
const SYSTEMS = {
	ClickHouse: "group name, e.g. netops-analyst",
	Airflow: "job name",
	SeaweedFS: "prefix, e.g. proactive/exports/",
	Metabase: "group name",
	"PII service": "database.table.column",
};
type System = keyof typeof SYSTEMS;

function SystemField({ value, onChange }: { value: System; onChange: (value: System) => void }) {
	return (
		<FormField label="System">
			{(id) => (
				<select
					id={id}
					value={value}
					onChange={(e) => {
						// Which form is shown is not part of a draft.
						e.stopPropagation();
						onChange(e.target.value as System);
					}}
				>
					{Object.keys(SYSTEMS).map((name) => (
						<option key={name}>{name}</option>
					))}
				</select>
			)}
		</FormField>
	);
}

/** The form for a system that has no request API yet. It sends and saves nothing. */
function ExampleForm({
	system,
	onSystem,
	footer,
}: {
	system: System;
	onSystem: (value: System) => void;
	footer: string;
}) {
	const [resource, setResource] = useState("");
	const [reason, setReason] = useState("");
	const pii = system === "PII service";
	return (
		<>
			<div className="form" style={{ gridTemplateColumns: "minmax(0,1fr)" }}>
				<SystemField value={system} onChange={onSystem} />
				<FormField label={pii ? "Column" : "Group or resource"}>
					{(id) => (
						<input
							id={id}
							placeholder={SYSTEMS[system]}
							value={resource}
							onChange={(e) => setResource(e.target.value)}
						/>
					)}
				</FormField>
				<FormField
					key={pii ? "hours" : "days"}
					label="Duration"
					note={
						pii
							? "At most 8 hours and 100 values per grant. Values revealed again are counted again."
							: "Every access has an end date and is then revoked automatically. The limit follows the group (max_ttl_days)."
					}
				>
					{(id) => (
						<select id={id}>
							{(pii
								? ["1 hour", "4 hours", "8 hours (maximum)"]
								: ["7 days", "30 days", "90 days"]
							).map((name) => (
								<option key={name}>{name}</option>
							))}
						</select>
					)}
				</FormField>
				<FormField label="Reason">
					{(id) => (
						<textarea
							id={id}
							rows={3}
							placeholder="What this access is needed for"
							value={reason}
							onChange={(e) => setReason(e.target.value)}
						/>
					)}
				</FormField>
				<div>
					<button
						type="button"
						className="btn pri"
						disabled={pii}
						onClick={() =>
							resource.trim() && reason.trim()
								? sampleOnly("Send request")
								: toast("Fill in the group or resource and the reason")
						}
					>
						Send request
					</button>
				</div>
			</div>
			<p className="muted mt-2.5">
				{pii
					? "This service is still locked, so requests cannot be sent yet. The flow: the domain data owner approves, then one rbac-admin. They are different people and not the requester."
					: footer}
			</p>
		</>
	);
}

export function AccessRequestPage() {
	const session = useSessionQuery();
	const client = useQueryClient();
	const [system, setSystem] = useState<System>("ClickHouse");
	// The two forms each have the System field, so the keyboard follows to the one that is shown.
	const forms = useRef<HTMLDivElement>(null);
	const swapped = useRef(false);
	useEffect(() => {
		if (!swapped.current) return;
		swapped.current = false;
		forms.current?.querySelector<HTMLElement>(":scope > :not([hidden]) select")?.focus();
	});
	const chooseSystem = (value: System) => {
		swapped.current = true;
		setSystem(value);
	};
	const enabled = session.data?.workflows_enabled === true;
	const { list, failed, items, total } = useRecords(enabled);
	const mine = items?.filter((r) => r.kind === "access");
	const older = total > (items?.length ?? 0);
	const live = enabled && system === "ClickHouse";
	return (
		<>
			<PageHead title="Request access" aside={<Tag tone="warn">rbac-api not connected</Tag>}>
				One place for access to ClickHouse, Airflow, SeaweedFS and Metabase. Only requests
				for ClickHouse datasets can be recorded so far.{" "}
				{session.data && !enabled
					? `${DISABLED_MESSAGE} ${NEXT_STEP.access}`
					: "Access is decided in the RBAC repository, not here."}
			</PageHead>
			{session.isError ? (
				<p role="alert" className="note">
					Session unavailable. Sign in again.
				</p>
			) : null}
			{session.data ? (
				<div
					className="split"
					style={{ gridTemplateColumns: "minmax(0,5fr) minmax(0,7fr)" }}
				>
					<section className="panel">
						<header>
							<h3 aria-level={2}>New request</h3>
							{live ? null : (
								<SampleTag what="An example form. It sends and saves nothing." />
							)}
						</header>
						<div ref={forms} className="pb">
							{enabled ? (
								// Kept while another system is looked at, so what is typed stays.
								<div hidden={!live}>
									<DraftEditor
										kind="access"
										session={session.data}
										onSaved={() =>
											void client.invalidateQueries({
												queryKey: ["requests"],
											})
										}
									>
										<SystemField value={system} onChange={chooseSystem} />
									</DraftEditor>
								</div>
							) : null}
							{live ? null : (
								<ExampleForm
									system={system}
									onSystem={chooseSystem}
									footer={`Nothing is sent from this form. ${enabled ? "Only ClickHouse datasets can be recorded today. " : ""}Membership is stored in the rbac database, not in git, and rbac-worker applies it to the target system.`}
								/>
							)}
						</div>
					</section>
					<div className="grid content-start gap-4">
						{enabled ? (
							<section className="panel" aria-label="Recorded access requests">
								<header>
									<h3 aria-level={2}>Recorded requests</h3>
									<Link href="/changes" className="lk -my-1">
										{older
											? "See all, older ones included"
											: "See all requests"}
									</Link>
								</header>
								{failed ? (
									<div className="pb">
										<LoadError
											title="Requests unavailable or unauthorized"
											subject="these requests"
											error={list.error}
											message="Nothing is shown because it could not be read."
											inPanel
											onRetry={() => void list.refetch()}
										/>
									</div>
								) : list.isPending ? (
									<LoadingSkeleton label="Loading requests…" className="p-4" />
								) : null}
								{mine?.length === 0 ? (
									<p className="pb muted">
										{older
											? `No access request among the newest ${items?.length} records.`
											: "No access request visible to you."}
									</p>
								) : null}
								<div className="list">
									{mine?.map((r) => (
										<div key={r.id}>
											<div className="grow">
												<b>{r.body.title}</b> · {r.body.dataset}
												<div className="muted">
													{r.actor} · not granted by this record
												</div>
											</div>
											<Tag>{r.status}</Tag>
										</div>
									))}
								</div>
							</section>
						) : null}
						<section className="panel">
							<header>
								<h3 aria-level={2}>Queue</h3>
								<span className="flex items-center gap-2">
									<SampleTag what="Example requests from other people." />
									<span className="muted">{SAMPLE_ACCESS_REQUESTS.length}</span>
								</span>
							</header>
							<div className="list">
								{SAMPLE_ACCESS_REQUESTS.map((r) => (
									<div key={r.id}>
										<span className="mono">{r.id}</span>
										<div className="grow">
											<b>{r.system}</b> · {r.what}
											<div className="muted">
												{r.by} · {r.state}
											</div>
										</div>
										<Tag tone={r.tone}>{r.tag}</Tag>
									</div>
								))}
							</div>
						</section>
					</div>
				</div>
			) : null}
		</>
	);
}
