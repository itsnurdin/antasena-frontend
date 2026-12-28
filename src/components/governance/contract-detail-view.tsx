"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import type { ReactNode } from "react";
import { DatasetLink, useKnownDatasets } from "@/components/catalog/dataset-link";
import { JobLink } from "@/components/jobs/job-link";
import { Detail, type RailItem, SectionRail } from "@/components/portal/split";
import { Tag } from "@/components/portal/tag";
import { toast } from "@/components/portal/toast";
import { Breakable } from "@/components/ui/breakable";
import { LoadError } from "@/components/ui/load-error";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { isNotFound } from "@/lib/access-error";
import { metadataApi, specsApi } from "@/lib/api";
import { describeCron } from "@/lib/cron";
import { jobsQuery } from "@/lib/queries";
import type { ContractDetail, JsonValue } from "@/lib/spec-types";
import { DeclaredRules } from "./check-list";
import { KeyValues } from "./record-list";
import { Code, plainText } from "./shared";

const NONE = "Not declared";
const UNREAD = "Could not load";

const SECTIONS: RailItem[] = [
	{ id: "contract-schema", label: "Schema", icon: "cols" },
	{ id: "contract-ownership", label: "Ownership", icon: "access" },
	{ id: "contract-service", label: "Service level", icon: "hist" },
	{ id: "contract-rules", label: "Rules", icon: "quality" },
	{ id: "contract-privacy", label: "Privacy", icon: "lock" },
	{ id: "contract-consumers", label: "Consumers", icon: "use" },
];
const SOURCE: RailItem = { id: "contract-source", label: "Source", icon: "guide" };

/** One dataset contract: the record beside the list, with the rail of its sections. */
export function ContractRecord({ dataset }: { dataset: string }) {
	const { data, isPending, isError, error, refetch } = useQuery({
		queryKey: ["contract", dataset],
		queryFn: () => specsApi.contract(dataset),
		retry: false,
	});
	const inCatalog = useKnownDatasets().has(dataset);

	if (data && !isError) return <Contract data={data} />;
	return (
		<Detail icon="contracts" title={<Breakable text={dataset} />} label={dataset}>
			{isPending ? (
				<LoadingSkeleton label="Loading contract..." />
			) : isNotFound(error) ? (
				<>
					<output className="muted block">
						No data contract is declared under this name, so there are no declared
						checks or SLA to show.
					</output>
					{inCatalog ? (
						<p className="mt-3">
							In the data catalog: <DatasetLink id={dataset} />
						</p>
					) : null}
				</>
			) : (
				<LoadError
					title="Unable to load the contract"
					subject="Morax metadata"
					error={error}
					inPanel
					onRetry={() => void refetch()}
				/>
			)}
		</Detail>
	);
}

/** What a second read says about one value: still reading, unreadable, not declared, or the value. */
function readOf<T>(
	query: { data?: T; isPending: boolean; isError: boolean; error: unknown },
	value: (data: T) => ReactNode,
): ReactNode {
	if (query.isPending) return "Loading…";
	if (query.isError) return isNotFound(query.error) ? NONE : UNREAD;
	return (query.data && value(query.data)) || NONE;
}

function serviceRows(sla: Record<string, JsonValue>): [string, ReactNode][] {
	const { freshness_column: column, freshness_max_hours: hours, ...others } = sla;
	return [
		["Freshness column", plainText(column) || NONE],
		["Freshness max", typeof hours === "number" ? `${hours} hours` : plainText(hours) || NONE],
		...Object.entries(others).map(([key, value]): [string, ReactNode] => [
			`SLA ${key.replace(/_/g, " ")}`,
			plainText(value),
		]),
	];
}

function supportText(support: JsonValue): string {
	if (!support || typeof support !== "object" || Array.isArray(support))
		return plainText(support);
	const { channel, escalation, ...others } = support;
	if (!channel) return plainText(support);
	const more = Object.keys(others).length ? `; ${plainText(others)}` : "";
	return `${plainText(channel)}${escalation ? ` (escalation: ${plainText(escalation)})` : ""}${more}`;
}

function Contract({ data }: { data: ContractDetail }) {
	const id = data.dataset;
	// The contract does not repeat the columns, the owner or the retention: the definition has them.
	const definition = useQuery({
		queryKey: ["definition", id],
		queryFn: () => specsApi.definition(id),
		retry: false,
	});
	const metadata = useQuery({
		queryKey: ["dataset-metadata", id],
		queryFn: () => metadataApi.dataset(id),
		retry: false,
	});
	const jobs = useQuery(jobsQuery(true));
	const writers = (jobs.data ?? []).filter((job) => job.output === id);

	return (
		<>
			<SectionRail items={data.spec_text ? [...SECTIONS, SOURCE] : SECTIONS} />
			<Detail
				icon="contracts"
				title={<Breakable text={id} />}
				label={id}
				tags={data.example ? <Tag>example</Tag> : null}
				sections
				actions={
					<>
						<div className="min-w-0">
							<div className="muted">
								Contract {data.version || "without a version"} ·{" "}
								{data.status ?? "status not stated"} ·{" "}
								{data.effective_from ? `from ${data.effective_from} · ` : ""}source:
								morax: <Breakable text={data.source_path} />
							</div>
						</div>
						<button
							type="button"
							className="btn sm"
							onClick={() =>
								toast(
									"A contract change is made as a merge request to Morax. Nothing was changed.",
								)
							}
						>
							Propose change
						</button>
					</>
				}
			>
				<div id="contract-schema">
					{definition.data ? (
						<Link
							href={`/tables/${encodeURIComponent(id)}`}
							className="link float-right text-[13px]"
						>
							View table definition
						</Link>
					) : null}
					<h3>Schema</h3>
					{definition.isPending ? (
						<p className="muted">Loading columns…</p>
					) : definition.isError ? (
						<p className="muted">
							{isNotFound(definition.error)
								? "Morax has no table definition with this name, so its columns are not declared."
								: "The table definition could not be loaded, so its columns are not shown."}
						</p>
					) : definition.data.columns.length ? (
						<KeyValues
							rows={definition.data.columns.map((column) => [
								`${column.name} ${column.type}`,
								column.comment || "No comment",
							])}
						/>
					) : (
						<p className="muted">No columns declared.</p>
					)}
				</div>
				<div id="contract-ownership">
					<h3>Ownership</h3>
					<KeyValues
						rows={[
							["Owner", readOf(definition, (table) => table.owner)],
							[
								"Steward",
								readOf(metadata, (found) =>
									found.status === "available" || found.steward
										? found.steward
										: UNREAD,
								),
							],
							["Support", supportText(data.support) || NONE],
							["Description", data.description || NONE],
						]}
					/>
				</div>
				<div id="contract-service">
					<h3>Service level</h3>
					<KeyValues
						rows={[
							...serviceRows(data.sla),
							[
								"Update schedule",
								jobs.isPending
									? "Loading…"
									: jobs.isError
										? UNREAD
										: writers.length
											? writers.map((job) => (
													<div key={job.id}>
														derived from the job:{" "}
														{describeCron(job.interval) ??
															job.interval ??
															"no schedule"}{" "}
														(<JobLink id={job.id} />)
													</div>
												))
											: "No job that you can see writes this table",
							],
							["Change policy", plainText(data.change_policy) || NONE],
							["Retention", readOf(definition, (table) => table.ttl_rule)],
							[
								"Guarantees",
								data.guarantees.length
									? data.guarantees.map((item) => (
											<div key={plainText(item)}>{plainText(item)}</div>
										))
									: NONE,
							],
						]}
					/>
				</div>
				<div id="contract-rules">
					<h3>Quality rules</h3>
					<DeclaredRules checks={data.checks} />
					<KeyValues
						rows={[
							[
								"Contract read by",
								data.enforced_by.length
									? data.enforced_by.map((job) => (
											<JobLink key={job} id={job} className="block" />
										))
									: "No hook of a job that you can see",
							],
						]}
					/>
					<p role="note" className="muted mt-2 text-[13px]">
						{data.results_note}
					</p>
				</div>
				<div id="contract-privacy">
					<h3>Privacy</h3>
					<KeyValues
						rows={[
							[
								"Classification",
								readOf(definition, (table) => table.pii_classification),
							],
							["Handling", readOf(definition, (table) => table.pii_rationale)],
							["PII columns", readOf(definition, (t) => t.pii_columns.join(", "))],
							["Reader role", readOf(definition, (table) => table.pii_reader_role)],
						]}
					/>
				</div>
				<div id="contract-consumers">
					<h3>External consumers (written by hand)</h3>
					{data.consumers.length ? (
						<div className="chips">
							{data.consumers.map((item) => (
								<Tag key={plainText(item)} tone="info">
									{plainText(item)}
								</Tag>
							))}
						</div>
					) : (
						<p>No consumers declared.</p>
					)}
					<p className="muted mt-1.5">
						Internal producers and consumers are derived from jobs, SQL and views, never
						written in the contract.
					</p>
				</div>
				{data.spec_text ? (
					<div id="contract-source">
						<h3>Contract (as written in Morax)</h3>
						<Code label="Contract source">{data.spec_text}</Code>
					</div>
				) : null}
			</Detail>
		</>
	);
}
