import Link from "next/link";
import type { ReactNode } from "react";
import { DatasetLink } from "@/components/metadata/relationships";
import { Tag } from "@/components/portal/tag";
import { Breakable } from "@/components/ui/breakable";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
	entityHref,
	type OntologyEntity,
	type OntologyRelationship,
	type Representation,
} from "@/lib/metadata-types";
import { cardinalityName } from "./graph-layout";

function Table({ label, head, children }: { label: string; head: string[]; children: ReactNode }) {
	return (
		<ScrollArea label={`${label}, scrollable`} className="tw">
			<table aria-label={label}>
				<thead>
					<tr>
						{head.map((name) => (
							<th key={name} scope="col">
								{name}
							</th>
						))}
					</tr>
				</thead>
				<tbody>{children}</tbody>
			</table>
		</ScrollArea>
	);
}

function Nothing({ span, children }: { span: number; children: ReactNode }) {
	return (
		<tr>
			<td colSpan={span} className="muted">
				{children}
			</td>
		</tr>
	);
}

/** The server withholds these for an entity it could not validate, declared or not. */
function absent(entity: OntologyEntity) {
	return (
		<span className="muted">
			{entity.state === "declared" ? "Not declared" : "Could not be resolved"}
		</span>
	);
}

/** The forms of an entity other than its table to use. */
export function otherTables(entity: OntologyEntity): Representation[] {
	return entity.representations.filter(
		(r) => !r.canonical && r.table_id !== entity.canonical_table,
	);
}

export function EntitiesPanel({
	complete,
	entities,
	open,
	asked,
}: {
	/** Only a complete response can show that something is not declared. */
	complete: boolean;
	entities: OntologyEntity[];
	/** The entity whose details the page shows. */
	open?: string;
	/** The reader chose it, so its row is marked. */
	asked: boolean;
}) {
	return (
		<nav className="panel" aria-label="Entities">
			<header>
				<h3 aria-level={2}>Entities</h3>
			</header>
			<Table
				label="Declared entities"
				head={["Entity", "Type", "Canonical table", "Key", "Grain"]}
			>
				{entities.map((entity) => (
					<tr key={entity.id} className={asked && entity.id === open ? "sel" : undefined}>
						<td>
							<Link
								href={entityHref(entity)}
								scroll={false}
								className="hover:underline"
								aria-label={
									entity.state === "unresolved"
										? `${entity.name}, unresolved`
										: entity.name
								}
								aria-current={entity.id === open ? "true" : undefined}
							>
								<b>{entity.name}</b>
							</Link>
							{entity.state === "unresolved" ? (
								<div>
									<Tag tone="warn">Unresolved</Tag>
								</div>
							) : null}
						</td>
						<td>
							{entity.kind ? <Tag tone="acc">{entity.kind}</Tag> : absent(entity)}
						</td>
						<td>
							{entity.canonical_table && entity.state === "declared" ? (
								<DatasetLink id={entity.canonical_table} className="btn sm mono" />
							) : (
								absent(entity)
							)}
						</td>
						<td className="mono">
							{entity.key.length ? (
								<Breakable text={entity.key.join(", ")} />
							) : (
								absent(entity)
							)}
						</td>
						<td>{entity.grain ?? absent(entity)}</td>
					</tr>
				))}
				{entities.length ? null : (
					<Nothing span={5}>
						{complete
							? "This domain has no entities yet."
							: "No entities in this response, which is incomplete."}
					</Nothing>
				)}
			</Table>
		</nav>
	);
}

export function RepresentationsPanel({
	complete,
	entities,
}: {
	complete: boolean;
	entities: OntologyEntity[];
}) {
	const rows = entities.flatMap((entity) =>
		otherTables(entity).map((table) => ({ entity, table })),
	);
	return (
		<section className="panel" aria-label="Other representing tables">
			<header>
				<h3 aria-level={2}>Other representing tables</h3>
			</header>
			<Table label="Other representing tables" head={["Table", "Entity", "Type", "Grain"]}>
				{rows.map(({ entity, table }) => (
					<tr key={`${entity.id} ${table.table_id}`}>
						<td className="mono">
							<DatasetLink id={table.table_id} className="hover:underline" />
						</td>
						<td>{entity.name}</td>
						<td>{table.kind ? <Tag>{table.kind}</Tag> : absent(entity)}</td>
						<td>{table.grain ?? absent(entity)}</td>
					</tr>
				))}
				{rows.length ? null : (
					<Nothing span={4}>
						{complete ? "None declared" : "None in this response, which is incomplete."}
					</Nothing>
				)}
			</Table>
		</section>
	);
}

export function RelationsPanel({
	complete,
	relationships,
	entities,
}: {
	complete: boolean;
	relationships: OntologyRelationship[];
	/** Of every domain, to name the other side. */
	entities: OntologyEntity[];
}) {
	return (
		<section className="panel" aria-label="Relations">
			<header>
				<h3 aria-level={2}>Relations</h3>
			</header>
			<Table
				label="Declared ontology relationships"
				head={["Name", "From", "To", "Cardinality", "Join", "Enforced by"]}
			>
				{relationships.map((r) => {
					const target =
						entities.find((entity) => entity.id === r.target_entity)?.name ??
						r.target_entity;
					return (
						<tr key={r.id}>
							<td className="mono">
								<Breakable text={r.name} />
								{r.state === "declared" ? null : (
									<div>
										<Tag tone="warn">Unresolved</Tag>
									</div>
								)}
								{r.message ? <p className="muted">{r.message}</p> : null}
							</td>
							<td className="mono">
								<DatasetLink id={r.source_table} className="hover:underline" />
							</td>
							<td className="mono">
								<DatasetLink id={r.target_table} className="hover:underline" />
								{target ? <span className="muted"> ({target})</span> : null}
							</td>
							<td>
								{cardinalityName(r.cardinality) ?? (
									<span className="muted">Not declared</span>
								)}
							</td>
							<td className="mono">
								{r.join.length ? (
									r.join
										.map((j) => `${j.source ?? "?"} = ${j.target ?? "?"}`)
										.join(", ")
								) : (
									<span className="muted">Not declared</span>
								)}
							</td>
							<td>
								{r.enforced_by ? (
									<Tag tone={r.enforced_by === "declared" ? "warn" : "ok"}>
										{r.enforced_by}
									</Tag>
								) : (
									<Tag tone="warn">not declared</Tag>
								)}
							</td>
						</tr>
					);
				})}
				{relationships.length ? null : (
					<Nothing span={6}>
						{complete
							? "No relationships are declared."
							: "No relationships in this response, which is incomplete."}{" "}
						Joins are never inferred.
					</Nothing>
				)}
			</Table>
			<div className="pb muted">
				The morax CI checks that every table and join column really exists (ontology
				references). Cross-domain relations are written in the file of the domain that owns
				the source table.
			</div>
		</section>
	);
}
