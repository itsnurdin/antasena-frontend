"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { DatasetLink } from "@/components/catalog/dataset-link";
import { Detail, type RailItem, SectionRail } from "@/components/portal/split";
import { Tag } from "@/components/portal/tag";
import { Breakable } from "@/components/ui/breakable";
import { LoadError } from "@/components/ui/load-error";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { isNotFound } from "@/lib/access-error";
import { specsApi } from "@/lib/api";
import type { DefinitionDetail } from "@/lib/spec-types";
import { type KeyValue, KeyValues } from "./record-list";
import { Code } from "./shared";

const NONE = "Not declared";

/** One declared definition: the record beside the list, with the rail of its sections. */
export function DefinitionRecord({ tableId }: { tableId: string }) {
	const { data, isPending, isError, error, refetch } = useQuery({
		queryKey: ["definition", tableId],
		queryFn: () => specsApi.definition(tableId),
		retry: false,
	});

	if (data && !isError) return <Definition data={data} />;
	return (
		<Detail icon="resources" title={<Breakable text={tableId} />} label={tableId}>
			{isPending ? (
				<LoadingSkeleton label="Loading definition..." />
			) : isNotFound(error) ? (
				<output className="muted block">
					Morax has no definition with this name that you can see. It may have been
					renamed or removed.
				</output>
			) : (
				<LoadError
					title="Unable to load the definition"
					subject="Morax metadata"
					error={error}
					inPanel
					onRetry={() => void refetch()}
				/>
			)}
		</Detail>
	);
}

function Definition({ data }: { data: DefinitionDetail }) {
	const inCatalog: KeyValue = ["Data catalog", <DatasetLink key="id" id={data.id} />];
	const rail: RailItem[] = [
		{ id: "definition-physical", label: "Definition", icon: "info" },
		{ id: "definition-columns", label: "Columns", icon: "cols", badge: data.columns.length },
		{ id: "definition-privacy", label: "Privacy", icon: "lock" },
		...(data.query
			? [{ id: "definition-query", label: "View query", icon: "schemas" as const }]
			: []),
		{ id: "definition-source", label: "Source", icon: "guide" },
		...(data.local_ddl
			? [{ id: "definition-ddl", label: "Local DDL", icon: "resources" as const }]
			: []),
	];
	return (
		<>
			<SectionRail items={rail} />
			<Detail
				icon="resources"
				title={<Breakable text={data.id} />}
				label={data.id}
				tags={data.example ? <Tag>example</Tag> : null}
				sections
				actions={
					<>
						<div className="min-w-0">
							<div className="muted">
								{data.namespace} · {data.kind} · {data.tier || "no tier"} · source:
								morax: <Breakable text={data.source_path} />
							</div>
						</div>
						{data.contract_path ? (
							<Link
								href={`/contracts/${encodeURIComponent(data.id)}`}
								className="btn sm"
							>
								View data contract
							</Link>
						) : null}
					</>
				}
			>
				<div id="definition-physical">
					<h3>Definition</h3>
					<KeyValues
						rows={[
							["Description", data.description || NONE],
							["Owner", data.owner || NONE],
							["Database", data.database || NONE],
							["Engine", data.engine || NONE],
							["ORDER BY", data.order_by.join(", ") || NONE],
							["PARTITION BY", data.partition_by || NONE],
							["Version column", data.version_column || NONE],
							["Is-deleted column", data.is_deleted_column || NONE],
							["TTL", data.ttl_rule || NONE],
							["TTL rationale", data.ttl_rationale || NONE],
							["Federated source", data.federated ? "Yes" : "No"],
							...(data.kind === "database" ? [] : [inCatalog]),
						]}
					/>
				</div>
				<div id="definition-columns">
					<h3>Columns</h3>
					{data.columns.length ? (
						<ScrollArea label="Declared columns, scrollable" className="tw">
							<table aria-label="Declared columns">
								<thead>
									<tr>
										<th scope="col">Name</th>
										<th scope="col">Type</th>
										<th scope="col">Labels</th>
										<th scope="col">Comment</th>
									</tr>
								</thead>
								<tbody>
									{data.columns.map((column) => (
										<tr key={column.name}>
											<td className="mono">
												<Breakable text={column.name} />
											</td>
											<td className="mono">{column.type || NONE}</td>
											<td>
												<div className="chips">
													{column.labels.map((label) => (
														<Tag key={label}>{label}</Tag>
													))}
												</div>
											</td>
											<td>{column.comment}</td>
										</tr>
									))}
								</tbody>
							</table>
						</ScrollArea>
					) : (
						<p className="muted">No columns declared.</p>
					)}
				</div>
				<div id="definition-privacy">
					<h3>Privacy</h3>
					<KeyValues
						rows={[
							["Classification", data.pii_classification || NONE],
							["PII columns", data.pii_columns.join(", ") || NONE],
							["Reader role", data.pii_reader_role || NONE],
							["Rationale", data.pii_rationale || NONE],
						]}
					/>
				</div>
				{data.query ? (
					<div id="definition-query">
						<h3>View query</h3>
						<Code label="View query">{data.query}</Code>
					</div>
				) : null}
				<div id="definition-source">
					<h3>Specification (as written in Morax)</h3>
					{data.inherited_from.length ? (
						<p className="muted mb-3">
							Defaults are merged from {data.inherited_from.join(", ")}.
						</p>
					) : null}
					{data.spec_text ? (
						<Code label="Specification source">{data.spec_text}</Code>
					) : (
						<p className="muted">The specification text is not available.</p>
					)}
				</div>
				{data.local_ddl ? (
					<div id="definition-ddl">
						<h3>Local development DDL</h3>
						<p className="muted mb-3">
							What the local seed creates on a single ClickHouse node (the Replicated
							prefix is dropped). This is not the production statement; dvalin plans
							and applies the real one.
						</p>
						<Code label="Local development DDL">{data.local_ddl}</Code>
					</div>
				) : null}
			</Detail>
		</>
	);
}
