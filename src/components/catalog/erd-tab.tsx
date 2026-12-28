"use client";

import Link from "next/link";
import { MetadataNotice, MetadataRequestError } from "@/components/metadata/metadata-notice";
import { Relationships } from "@/components/metadata/relationships";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { type DatasetMetadata, entityHref, type OntologyRelationship } from "@/lib/metadata-types";
import type { CatalogEntry } from "@/lib/types";
import { useKnownDatasets } from "./dataset-link";
import { useDatasetMetadata } from "./dataset-metadata";
import { kindLabel } from "./facts";

const W = 235;
const RIGHT = 405;
const STEP = 130;

function boxHeight(lines: number) {
	return 30 + lines * 20;
}

function ErdBox({
	x,
	y,
	name,
	lines,
	focus = false,
}: {
	x: number;
	y: number;
	name: string;
	lines: string[];
	focus?: boolean;
}) {
	const short = name.length > 30 ? `${name.slice(0, 29)}…` : name;
	return (
		<g>
			<title>{name}</title>
			<rect
				className={focus ? "box f" : "box"}
				x={x}
				y={y}
				width={W}
				height={boxHeight(lines.length)}
			/>
			<text x={x + 10} y={y + 20} style={{ fontWeight: 600 }}>
				{short}
			</text>
			{lines.map((line, index) => (
				<text key={line} className="mono" x={x + 10} y={y + 44 + index * 20}>
					{line}
				</text>
			))}
		</g>
	);
}

/** The other end of a relationship, with the join columns that belong to it. */
function otherEnd(id: string, row: OntologyRelationship) {
	const incoming = row.target_table === id;
	const columns = row.join.map((pair) => (incoming ? pair.source : pair.target) ?? "?");
	return {
		table: (incoming ? row.source_table : row.target_table) ?? "Unresolved table",
		columns: columns.length ? [...new Set(columns)].slice(0, 4) : ["join columns not declared"],
	};
}

function Diagram({ entry, rows }: { entry: CatalogEntry; rows: OntologyRelationship[] }) {
	const height = Math.max(rows.length ? 150 : 140, 20 + rows.length * STEP + 40);
	const cut = (text: string) => (text.length > 24 ? `${text.slice(0, 23)}…` : text);
	return (
		<ScrollArea label="Entity relationship diagram, scrollable" className="gwrap">
			<svg
				className="g block h-auto w-full max-w-[660px] min-w-[530px]"
				viewBox={`0 0 660 ${height}`}
				role="img"
				aria-label={
					rows.length
						? `${entry.name} and its declared relationships: ${rows.map((row) => `${row.name} with ${otherEnd(entry.id, row).table}`).join(", ")}`
						: `${entry.name}, without declared relationships`
				}
			>
				<ErdBox
					x={20}
					y={20}
					name={entry.name}
					lines={entry.columns.slice(0, 4).map((column) => column.name)}
					focus
				/>
				{rows.map((row, index) => {
					const y = 20 + index * STEP;
					const { table, columns } = otherEnd(entry.id, row);
					const start = 20 + W;
					const middle = (50 + y + 30) / 2;
					const label = (text: string, dy: number) => (
						<text
							className="mono"
							textAnchor="middle"
							x={(start + RIGHT) / 2}
							y={middle + dy}
							style={{ fill: "var(--muted)" }}
						>
							{cut(text)}
						</text>
					);
					return (
						<g key={row.id}>
							<path
								className="edge"
								d={`M${start} 50C${start + 60} 50 ${RIGHT - 60} ${y + 30} ${RIGHT} ${y + 30}`}
							/>
							{label(row.name, -8)}
							{label(kindLabel(row.cardinality ?? "cardinality not declared"), 16)}
							<ErdBox x={RIGHT} y={y} name={table} lines={columns} />
						</g>
					);
				})}
			</svg>
		</ScrollArea>
	);
}

function Entities({ data }: { data: DatasetMetadata }) {
	return data.entities.map((entity) => (
		<p key={entity.id} className="mt-3">
			{entity.canonical_table === data.table_id
				? "This is the table to use for "
				: "This table is another form of "}
			<Link href={entityHref(entity)} className="link">
				{entity.name}
			</Link>
			{entity.grain ? <span className="muted"> · {entity.grain}</span> : null}
		</p>
	));
}

export function ErdTab({ entry, onOpen }: { entry: CatalogEntry; onOpen: (id: string) => void }) {
	const { query, data } = useDatasetMetadata(entry.id);
	const known = useKnownDatasets();
	if (query.isPending) return <LoadingSkeleton label="Loading metadata…" />;
	if (query.isError || !data)
		return (
			<MetadataRequestError
				inPanel
				title="Metadata unavailable"
				error={query.error ?? new Error("No answer")}
				message="This metadata could not be read. Existing columns, lineage and drift remain available."
				retry={() => void query.refetch()}
			/>
		);
	const rows = data.relationships;
	const others = [...new Set(rows.map((row) => otherEnd(entry.id, row).table))].filter(
		(id) => id !== entry.id && known.has(id),
	);
	return (
		<>
			{rows.length || data.status === "available" ? (
				<Diagram entry={entry} rows={rows} />
			) : null}
			{rows.length ? (
				<p className="muted mt-2">
					Relationships declared in the ontology of the domain. ClickHouse has no foreign
					keys, and joins are never inferred.
				</p>
			) : data.status === "available" ? (
				<p className="muted mt-2">
					No relationships are declared for this table in the ontology. Add them in{" "}
					<span className="mono">
						resources/_ontology/{data.domain ?? "<domain>"}.yaml
					</span>{" "}
					with a merge request. Joins are never inferred.
				</p>
			) : null}
			{data.entities.length ? (
				<Entities data={data} />
			) : data.status === "available" ? (
				<p className="mt-3">No entity of the ontology is mapped to this table yet.</p>
			) : null}
			{others.length ? (
				<div className="mt-3 flex flex-wrap items-center gap-2">
					<span className="muted">Open</span>
					{others.map((id) => (
						<button
							key={id}
							type="button"
							className="btn sm"
							onClick={() => onOpen(id)}
						>
							{id}
						</button>
					))}
				</div>
			) : null}
			<div className="mt-3 grid gap-3 *:min-w-0">
				{rows.length ? <Relationships rows={rows} /> : null}
				<MetadataNotice data={data} />
			</div>
		</>
	);
}
