"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import type { ReactNode } from "react";
import { MetadataNotice } from "@/components/metadata/metadata-notice";
import { DatasetLink } from "@/components/metadata/relationships";
import { Tag } from "@/components/portal/tag";
import { cardinalityText } from "@/lib/entity-layout";
import {
	entityHref,
	glossaryHref,
	type MetadataStatus,
	type OntologyDomain,
	type OntologyEntity,
	type OntologyResponse,
} from "@/lib/metadata-types";
import { glossaryQuery } from "@/lib/queries";
import { otherTables } from "./ontology-tables";

/** True when both responses would put the same text in their metadata notice. */
function sameNotice(a: MetadataStatus, b: MetadataStatus) {
	const text = (d: MetadataStatus) =>
		JSON.stringify([
			d.status,
			d.review_status,
			d.message,
			Boolean(d.source?.toLowerCase().includes("preview")),
			d.diagnostics,
		]);
	return text(a) === text(b);
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
	return (
		<div className="items-start! px-[18px]!">
			<dt className="w-[240px] flex-none">
				{label}
				{hint ? <span className="muted block text-xs">{hint}</span> : null}
			</dt>
			<dd className="grow wrap-anywhere">{children}</dd>
		</div>
	);
}

/** "a, b or c" */
function list(words: string[]): string {
	return words.length < 2
		? words.join("")
		: `${words.slice(0, -1).join(", ")} or ${words[words.length - 1]}`;
}

/** One business thing in plain words. What nobody has declared is one line, not empty panels. */
export function EntityDetail({
	entity,
	domain,
	data,
}: {
	entity: OntologyEntity;
	domain: OntologyDomain;
	data: OntologyResponse;
}) {
	const declared = entity.state === "declared";
	const glossary = useQuery({ ...glossaryQuery(), enabled: declared });
	const terms = glossary.data?.terms.filter((term) => term.entity_id === entity.id) ?? [];
	const notice = glossary.data && !sameNotice(glossary.data, data) ? glossary.data : null;
	const byId = new Map(data.entities.map((other) => [other.id, other]));
	const tables = new Set([
		entity.canonical_table,
		...entity.representations.map((r) => r.table_id),
	]);
	const isThis = (id: string | null, table: string | null) =>
		id ? id === entity.id : table !== null && tables.has(table);
	// Whatever their state: a declaration that could not be resolved is still a declaration.
	const connections = data.relationships.filter(
		(r) => isThis(r.source_entity, r.source_table) || isThis(r.target_entity, r.target_table),
	);
	const others = otherTables(entity);
	const complete = data.status === "available";
	const missing = [
		!entity.description && "a description",
		!entity.kind && "a kind",
		!connections.length && "connections to other entities",
		// Only a complete, readable glossary can show that there is no term.
		declared && glossary.data?.status === "available" && !terms.length && "glossary terms",
	].filter((word) => typeof word === "string");
	// The server withholds these for an entity it could not validate, declared or not.
	const absent = (
		<span className="muted">{declared ? "Not declared" : "Could not be resolved"}</span>
	);

	return (
		<section id="entity" className="panel scroll-mt-4" aria-labelledby="entity-name">
			<header>
				<h3 aria-level={2} id="entity-name">
					{entity.name}
				</h3>
				{entity.kind ? <Tag tone="acc">{entity.kind}</Tag> : null}
				{declared ? null : <Tag tone="warn">Unresolved</Tag>}
			</header>
			{entity.description ? (
				<p className="muted border-b border-line px-[18px] py-3">{entity.description}</p>
			) : null}
			<dl className="list">
				<Row label="Table to use" hint="The canonical table for this entity">
					{entity.canonical_table && declared ? (
						<DatasetLink id={entity.canonical_table} />
					) : (
						absent
					)}
				</Row>
				<Row label="What one row is">{entity.grain ?? absent}</Row>
				<Row label="What makes a row unique" hint="As declared, not checked in the data">
					{entity.key.length ? (
						<ul className="flex flex-wrap gap-1.5" aria-label="Key columns">
							{entity.key.map((column) => (
								<li key={column}>
									<Tag>{column}</Tag>
								</li>
							))}
						</ul>
					) : (
						absent
					)}
				</Row>
				{others.length ? (
					<Row label="Also found in" hint="Other tables about the same thing">
						<ul className="space-y-2">
							{others.map((r) => (
								<li key={r.table_id}>
									<DatasetLink id={r.table_id} />
									<p className="muted text-xs">
										{[r.kind, r.grain].filter(Boolean).join(" · ") ||
											"Role not declared"}
									</p>
								</li>
							))}
						</ul>
					</Row>
				) : null}
				{connections.length ? (
					<Row label="Connects to">
						<ul className="space-y-2">
							{connections.map((r) => {
								const source = byId.get(r.source_entity ?? "");
								const target = byId.get(r.target_entity ?? "");
								const outgoing = isThis(r.source_entity, r.source_table);
								const other = outgoing ? target : source;
								const otherTable = outgoing ? r.target_table : r.source_table;
								// Named when it is not simply one table to use joined to the other.
								const special =
									r.source_table !== source?.canonical_table ||
									r.target_table !== target?.canonical_table;
								const how = cardinalityText(
									r.cardinality,
									source?.name ?? r.source_entity ?? "",
									target?.name ?? r.target_entity ?? "",
								);
								return (
									<li key={r.id}>
										{other ? (
											<Link
												href={entityHref(other)}
												className="link font-semibold"
											>
												{other.name}
											</Link>
										) : (
											<span className="font-semibold">
												{otherTable ?? "Unknown"}
											</span>
										)}{" "}
										<span className="muted">
											({r.name.replaceAll("_", " ")})
										</span>
										{r.state === "declared" ? null : (
											<>
												{" "}
												<Tag tone="warn">Unresolved</Tag>
											</>
										)}
										{other ? null : (
											<p className="muted text-xs">
												{r.message ??
													"The other side is not listed as an entity."}
											</p>
										)}
										{special && r.source_table && r.target_table ? (
											<p className="muted text-xs">
												Between{" "}
												<span className="mono">{r.source_table}</span> and{" "}
												<span className="mono">{r.target_table}</span>
											</p>
										) : null}
										<p className="muted text-xs">
											{how ?? "How many of each is not declared"}
											{r.join.length
												? ` · matched on ${r.join.map((j) => `${j.source ?? "?"} = ${j.target ?? "?"}`).join(", ")}`
												: ""}
										</p>
									</li>
								);
							})}
						</ul>
					</Row>
				) : null}
				{terms.length || glossary.isError || notice ? (
					<Row label="Glossary terms">
						<section aria-label="Linked glossary terms">
							{glossary.isError ? (
								<>
									<p role="alert">Linked glossary terms are unavailable.</p>
									<button
										type="button"
										className="link"
										onClick={() => void glossary.refetch()}
									>
										Retry glossary
									</button>
								</>
							) : null}
							{notice ? <MetadataNotice data={notice} /> : null}
							<ul className="space-y-1">
								{terms.map((term) => (
									<li key={term.id}>
										<Link className="link" href={glossaryHref(term.id)}>
											{term.name}
										</Link>
									</li>
								))}
							</ul>
						</section>
					</Row>
				) : null}
			</dl>
			{declared && missing.length ? (
				<p className="muted border-t border-line px-[18px] py-3">
					{complete
						? `Nobody has declared ${list(missing)} for this entity yet.`
						: `This response is incomplete and has no ${list(missing.map((word) => word.replace(/^an? /, "")))} for this entity.`}{" "}
					Definitions are kept in Morax, in{" "}
					<span className="mono">{domain.source_path}</span>.
				</p>
			) : null}
		</section>
	);
}
