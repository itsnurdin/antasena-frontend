"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Tag } from "@/components/catalog/badges";
import { LoadError } from "@/components/ui/load-error";
import { PageTitle } from "@/components/ui/page-title";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { specsApi } from "@/lib/api";
import { BackLink, Code, Field, Section } from "./shared";

export function DefinitionDetailView({ tableId }: { tableId: string }) {
	const { data, isPending, isError, error, refetch } = useQuery({
		queryKey: ["definition", tableId],
		queryFn: () => specsApi.definition(tableId),
		retry: false,
	});

	return (
		<div className="flex flex-col gap-5">
			<BackLink href="/tables" label="Back to Table definitions" />
			{isPending ? (
				<LoadingSkeleton label="Loading definition..." />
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
						mono
					>
						<p className="text-sm">{data.description || "No description declared."}</p>
						<p className="flex flex-wrap gap-x-4 text-sm">
							<Link
								href={`/catalog?table=${encodeURIComponent(data.id)}`}
								className="inline-flex min-h-11 items-center underline underline-offset-2"
							>
								Open in the data catalog
							</Link>
							{data.contract_path ? (
								<Link
									href={`/contracts/${encodeURIComponent(data.id)}`}
									className="inline-flex min-h-11 items-center underline underline-offset-2"
								>
									View data contract
								</Link>
							) : null}
						</p>
					</PageTitle>

					<Section title="Physical definition">
						<dl className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
							<Field label="Engine (declared)" value={data.engine} />
							<Field label="Order by" value={data.order_by.join(", ")} />
							<Field label="Partition by" value={data.partition_by} />
							<Field label="Version column" value={data.version_column} />
							<Field label="Is-deleted column" value={data.is_deleted_column} />
							<Field label="Database" value={data.database} />
							<Field label="Owner" value={data.owner} />
							<Field label="Federated source" value={data.federated ? "Yes" : "No"} />
							<Field label="Specification path" value={data.source_path} />
						</dl>
					</Section>

					<Section title="Retention and privacy">
						<dl className="grid grid-cols-1 gap-5 sm:grid-cols-2">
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
							<div className="overflow-x-auto">
								<table
									aria-label="Declared columns"
									className="w-full text-left text-sm"
								>
									<thead className="border-b border-line text-accent">
										<tr>
											<th className="py-2 pr-4 font-medium">Name</th>
											<th className="py-2 pr-4 font-medium">Type</th>
											<th className="py-2 pr-4 font-medium">Labels</th>
											<th className="py-2 font-medium">Comment</th>
										</tr>
									</thead>
									<tbody>
										{data.columns.map((column) => (
											<tr
												key={column.name}
												className="border-b border-line last:border-0"
											>
												<td className="py-2 pr-4 font-mono text-ink">
													{column.name}
												</td>
												<td className="py-2 pr-4 font-mono text-muted">
													{column.type || "—"}
												</td>
												<td className="py-2 pr-4">
													<div className="flex flex-wrap gap-1">
														{column.labels.map((label) => (
															<Tag key={label}>{label}</Tag>
														))}
													</div>
												</td>
												<td className="py-2 text-muted">
													{column.comment}
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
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
