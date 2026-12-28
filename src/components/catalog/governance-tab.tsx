"use client";

import Link from "next/link";
import { JobLink } from "@/components/jobs/job-link";
import { Tag } from "@/components/portal/tag";
import { sampleOnly } from "@/components/portal/toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import { formatBytes, formatTimestamp } from "@/lib/format";
import type { CatalogEntry } from "@/lib/types";
import { useDatasetMetadata } from "./dataset-metadata";
import { count, Fact, Facts, kindLabel, None } from "./facts";

export function GovernanceTab({ entry }: { entry: CatalogEntry }) {
	const { data, fact } = useDatasetMetadata(entry.id);
	const { live, openmetadata: durin } = entry;
	const spec = !entry.source_path.startsWith("metadata-service:");
	const undeclared = <None>Not declared</None>;
	// Durin's own records do not carry these, so an empty one says nothing about the spec.
	const unstated = spec ? undeclared : <None>Not in the catalog data</None>;
	const unmeasured = <None>Not measured</None>;
	return (
		<>
			<Facts>
				<Fact label="Owner">{entry.owner || undeclared}</Fact>
				<Fact label="Custodian">
					<None>Not in the catalog data</None>
				</Fact>
				<Fact label="Steward">{fact(data?.steward)}</Fact>
				<Fact label="Domain">{fact(data?.domain)}</Fact>
				<Fact label="Namespace">{entry.namespace || undeclared}</Fact>
				<Fact label="Classification">
					{entry.pii_classification ?? undeclared}
					{entry.has_pii ? " · contains PII" : ""}
				</Fact>
				<Fact label="PII policy">
					{entry.pii_rationale ??
						(entry.has_pii === false && entry.pii_classification !== null
							? "No PII columns"
							: unstated)}
				</Fact>
				<Fact label="Retention (TTL)">
					{entry.ttl_rule ?? unstated}
					{entry.ttl_rationale ? (
						<div className="muted">{entry.ttl_rationale}</div>
					) : null}
				</Fact>
				<Fact label="Data origin">
					{entry.federated === null
						? undeclared
						: entry.federated
							? "Federated (spreadsheet or manual)"
							: "System of record"}
				</Fact>
				<Fact label="Backup">
					<None>Not connected. No backup is confirmed here</None>
				</Fact>
			</Facts>
			<div className="mt-2.5 flex flex-wrap gap-2">
				<button type="button" className="btn sm" onClick={() => sampleOnly("Add a note")}>
					Add a note
				</button>
				<Link href="/metadata/change" className="btn sm">
					Propose a change via MR
				</Link>
			</div>
			<p className="muted mt-2">
				Owner, PII, classification and contract belong to git (Morax): read only here,
				changes go through a merge request. Notes would belong to Durin and are not
				connected yet.
			</p>
			<div className="secs mt-4 border-t border-line pt-4">
				<div>
					<h3>Storage and source</h3>
					<Facts>
						<Fact label="Kind">{kindLabel(entry.kind)}</Fact>
						<Fact label="Engine">{entry.engine ?? unstated}</Fact>
						<Fact label="Order by">{entry.order_by.join(", ") || unstated}</Fact>
						<Fact label="Partition by">{entry.partition_by ?? unstated}</Fact>
						<Fact label="Observed storage">
							{live.exists
								? "Found in the connected ClickHouse"
								: "Live storage unavailable or table not found"}
						</Fact>
						<Fact label="Rows">
							{live.rows === null ? unmeasured : count(live.rows)}
						</Fact>
						<Fact label="Size">
							{live.bytes === null ? unmeasured : formatBytes(live.bytes)}
						</Fact>
						<Fact label="Last changed">
							{live.modified_at ? formatTimestamp(live.modified_at) : unmeasured}
						</Fact>
						<Fact label="Produced by">
							{entry.producer ? (
								<JobLink id={entry.producer} />
							) : spec ? (
								<None>No producer job declared</None>
							) : (
								unstated
							)}
						</Fact>
						<Fact label={spec ? "Spec file" : "Metadata source"}>
							{entry.source_path}
						</Fact>
					</Facts>
				</div>
				<div>
					<h3>Durin catalog</h3>
					{durin ? (
						<Facts>
							<Fact label="Description">
								{durin.description || <None>None</None>}
							</Fact>
							<Fact label="Owners">
								{durin.owners.join(", ") || <None>Not assigned</None>}
							</Fact>
							<Fact label="Tags">
								{durin.tags.length ? (
									<span className="chips">
										{durin.tags.map((tag) => (
											<Tag key={tag} tone="info">
												{tag}
											</Tag>
										))}
									</span>
								) : (
									<None>None assigned</None>
								)}
							</Fact>
							<Fact label="Full name">{durin.fqn}</Fact>
						</Facts>
					) : (
						<p className="muted">
							Durin catalog information is not available for this table. The catalog
							continues to use Morax specifications.
						</p>
					)}
				</div>
				{entry.query ? (
					<div>
						<h3>View query</h3>
						<ScrollArea as="pre" label="View query" className="code">
							{entry.query}
						</ScrollArea>
					</div>
				) : null}
			</div>
		</>
	);
}
