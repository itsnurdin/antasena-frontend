"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Tag } from "@/components/catalog/badges";
import { Breakable } from "@/components/ui/breakable";
import { LoadError } from "@/components/ui/load-error";
import { MissingRecord } from "@/components/ui/missing-record";
import { PageTitle } from "@/components/ui/page-title";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { isNotFound } from "@/lib/access-error";
import { specsApi } from "@/lib/api";
import { BackLink, Code, Field, Section } from "./shared";

export function DefinitionDetailView({ tableId }: { tableId: string }) {
	const { data, isPending, isError, error, refetch } = useQuery({
		queryKey: ["definition", tableId],
		queryFn: () => specsApi.definition(tableId),
		retry: false,
	});

	return (
		<div className="flex flex-col gap-4">
			<BackLink href="/tables" label="Back to Table definitions" />
			{isPending ? (
				<LoadingSkeleton label="Loading definition..." />
			) : isError && isNotFound(error) ? (
				<MissingRecord
					id={tableId}
					title="Morax has no definition with this name that you can see. It may have been renamed or removed."
				/>
			) : isError ? (
				<LoadError
					title="Unable to load the definition"
					subject="Morax metadata"
					error={error}
					onRetry={() => void refetch()}
				/>
			) : (
				<>
					<PageTitle
						eyebrow={`${data.namespace} / ${data.kind} / ${data.tier || "no tier"}`}
						title={data.id}
						record
					>
						<p className="text-sm">{data.description || "No description declared."}</p>
						<p className="flex flex-wrap gap-x-4 text-sm">
							<Link
								href={`/catalog?table=${encodeURIComponent(data.id)}`}
								className="link"
							>
								Open in the data catalog
							</Link>
							{data.contract_path ? (
								<Link
									href={`/contracts/${encodeURIComponent(data.id)}`}
									className="link"
								>
									View data contract
								</Link>
							) : null}
						</p>
					</PageTitle>

					<Section title="Physical definition">
						<dl className="grid grid-cols-1 gap-5 @lg:grid-cols-2 @3xl:grid-cols-3">
							<Field label="Engine (declared)" value={data.engine} />
							<Field label="Order by" value={data.order_by.join(", ")} />
							<Field label="Partition by" value={data.partition_by} />
							<Field label="Version column" value={data.version_column} />
							<Field label="Is-deleted column" value={data.is_deleted_column} />
							<Field label="Database" value={data.database} />
							<Field label="Owner" value={data.owner} />
							<Field label="Federated source" value={data.federated ? "Yes" : "No"} />
							<Field
								label="Specification path"
								value={<Breakable text={data.source_path} />}
							/>
						</dl>
					</Section>

					<Section title="Retention and privacy">
						<dl className="grid grid-cols-1 gap-5 @lg:grid-cols-2">
							<Field label="TTL rule" value={data.ttl_rule} />
							<Field label="TTL rationale" value={data.ttl_rationale} />
							<Field label="PII classification" value={data.pii_classification} />
							<Field label="PII reader role" value={data.pii_reader_role} />
							<Field label="PII columns" value={data.pii_columns.join(", ")} />
							<Field label="PII rationale" value={data.pii_rationale} />
						</dl>
					</Section>

					<Section title={`Columns (${data.columns.length})`}>
						{data.columns.length ? (
							<ScrollArea
								label="Declared columns, scrollable"
								className="rounded-md border border-line"
							>
								<table aria-label="Declared columns" className="metadata-table">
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
												<td className="text-ink">{column.name}</td>
												<td className="text-muted">{column.type || "—"}</td>
												<td>
													<div className="flex flex-wrap gap-1">
														{column.labels.map((label) => (
															<Tag key={label}>{label}</Tag>
														))}
													</div>
												</td>
												<td className="text-muted">{column.comment}</td>
											</tr>
										))}
									</tbody>
								</table>
							</ScrollArea>
						) : (
							<p className="text-sm text-muted">No columns declared.</p>
						)}
					</Section>

					{data.query ? (
						<Section title="View query">
							<Code label="View query">{data.query}</Code>
						</Section>
					) : null}

					<Section title="Specification (as written in Morax)">
						{data.inherited_from.length ? (
							<p className="mb-3 text-sm text-muted">
								Defaults are merged from {data.inherited_from.join(", ")}.
							</p>
						) : null}
						{data.spec_text ? (
							<Code label="Specification source">{data.spec_text}</Code>
						) : (
							<p className="text-sm text-muted">
								The specification text is not available.
							</p>
						)}
					</Section>

					{data.local_ddl ? (
						<Section title="Local development DDL">
							<p className="mb-3 text-sm text-muted">
								What the local seed creates on a single ClickHouse node (the
								Replicated prefix is dropped). This is not the production statement;
								dvalin plans and applies the real one.
							</p>
							<Code label="Local development DDL">{data.local_ddl}</Code>
						</Section>
					) : null}
				</>
			)}
		</div>
	);
}
