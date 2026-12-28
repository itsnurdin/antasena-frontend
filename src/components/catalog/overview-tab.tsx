"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import type { ReactNode } from "react";
import { MetadataNotice, MetadataRequestError } from "@/components/metadata/metadata-notice";
import { initials } from "@/components/portal/menu-footer";
import { Tag } from "@/components/portal/tag";
import { describeCron } from "@/lib/cron";
import { entityHref, glossaryHref, type OntologyEntity, productHref } from "@/lib/metadata-types";
import { jobsQuery } from "@/lib/queries";
import type { CatalogEntry } from "@/lib/types";
import { useDatasetMetadata } from "./dataset-metadata";
import { Fact, Facts, None } from "./facts";

const jobHref = (id: string) => `/jobs/${encodeURIComponent(id)}`;

/** The schedule of the job that writes the table, in the words of its cron expression. */
function Schedule({ entry }: { entry: CatalogEntry }) {
	const { data: jobs, isPending } = useQuery(jobsQuery(true));
	const { producer } = entry;
	if (!producer) {
		// A job can carry the table's name without being declared as its producer.
		const namesake = jobs?.some((job) => job.id === entry.id);
		return (
			<>
				<None>
					{entry.source_path.startsWith("metadata-service:")
						? "Not in the catalog data"
						: "No producer job declared"}
				</None>
				{namesake ? (
					<>
						{" · "}
						<Link href={jobHref(entry.id)} className="link">
							Job with the same name
						</Link>
					</>
				) : null}
			</>
		);
	}
	const job = jobs?.find((item) => item.id === producer);
	const words = describeCron(job?.interval);
	return (
		<>
			{job?.interval ? (
				<span title={`Cron: ${job.interval}. The job states no timezone.`}>
					{words ?? <code className="font-mono">{job.interval}</code>}
				</span>
			) : (
				<None>
					{job ? "No schedule declared" : isPending ? "Loading…" : "Could not load"}
				</None>
			)}
			{" · "}
			<Link href={jobHref(producer)} className="link">
				Producer job
			</Link>
		</>
	);
}

function Person({ name, duty }: { name: ReactNode; duty: string }) {
	return (
		<div className="own">
			<span className="avt" aria-hidden="true">
				{typeof name === "string" ? initials(name.replaceAll(/[-_]/g, " ")) : "-"}
			</span>
			<span>
				{name}
				<small>{duty}</small>
			</span>
		</div>
	);
}

/** What the open table is to an entity: its canonical table, or the kind of another form of it. */
function formOf(entity: OntologyEntity, id: string): string {
	if (entity.canonical_table === id) return "canonical";
	return entity.representations.find((item) => item.table_id === id)?.kind ?? "another form";
}

export function OverviewTab({ entry }: { entry: CatalogEntry }) {
	const { query, data, fact } = useDatasetMetadata(entry.id);
	const contract = data?.contract;
	const target = contract?.sla?.freshness_max_hours;
	const undeclared = <None>Not declared</None>;
	return (
		<>
			<div>
				<h3>Description</h3>
				<p>{entry.description || <None>No description in the spec.</None>}</p>
			</div>
			<div>
				<h3>Summary</h3>
				<Facts>
					<Fact label="Tier">{entry.tier || undeclared}</Fact>
					<Fact label="Classification">
						{entry.pii_classification ?? undeclared}
						{entry.has_pii ? " (has PII columns)" : ""}
					</Fact>
					<Fact label="Contract">
						{fact(
							contract ? (
								<>
									v{contract.version} · {contract.status ?? "status not declared"}{" "}
									·{" "}
									<Link
										href={`/contracts/${encodeURIComponent(entry.id)}`}
										className="btn sm"
										aria-label="Open the data contract"
									>
										Open
									</Link>
								</>
							) : null,
						)}
					</Fact>
					<Fact label="Update schedule">
						<Schedule entry={entry} />
					</Fact>
					<Fact label="Freshness">
						<Tag>Not measured</Tag>
						{typeof target === "number" ? (
							<span className="muted"> target {target} h (contract)</span>
						) : null}
					</Fact>
				</Facts>
			</div>
			<div>
				<h3>Owner and steward</h3>
				<Person name={entry.owner || undeclared} duty="Owner" />
				<Person name={fact(data?.steward)} duty="Steward" />
			</div>
			<div>
				<h3>Domain</h3>
				<Facts>
					<Fact label="Domain / namespace">
						{fact(data?.domain)} / {entry.namespace || "-"}
					</Fact>
					<Fact label="Data product">
						{fact(
							data?.products?.length ? (
								<span className="chips">
									{data.products.map((product) => (
										<Link
											key={product.id}
											href={productHref(product.id)}
											className="tag acc"
										>
											{product.name}
										</Link>
									))}
								</span>
							) : null,
						)}
					</Fact>
				</Facts>
			</div>
			<div>
				<h3>Business meaning</h3>
				<Facts>
					<Fact label="Entity (ontology)">
						{fact(
							data?.entities?.length
								? data.entities.map((entity) => (
										<div key={entity.id}>
											<Link href={entityHref(entity)} className="btn sm">
												{entity.name}
											</Link>{" "}
											<span className="muted">
												{formOf(entity, entry.id)}
											</span>
										</div>
									))
								: null,
							"Not mapped yet",
						)}
					</Fact>
					<Fact label="Business terms">
						{fact(
							data?.glossary_terms?.length ? (
								<span className="chips">
									{data.glossary_terms.map((term) => (
										<Link
											key={term.id}
											href={glossaryHref(term.id)}
											className="btn sm"
										>
											{term.name}
										</Link>
									))}
								</span>
							) : null,
						)}
					</Fact>
				</Facts>
			</div>
			{data ? <MetadataNotice data={data} /> : null}
			{query.isError ? (
				<MetadataRequestError
					inPanel
					title="Semantic metadata unavailable"
					error={query.error}
					retry={() => void query.refetch()}
				/>
			) : null}
			<p className="muted">
				The fields above belong to git (Morax) and change through a merge request. The
				schedule is read from the producer job, not written by hand.
				{entry.source_path.startsWith("resources/") ? (
					<>
						{" "}
						<Link href={`/tables/${encodeURIComponent(entry.id)}`} className="link">
							Table definition
						</Link>
					</>
				) : null}
			</p>
		</>
	);
}
