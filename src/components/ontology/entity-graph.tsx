"use client";

import { useId } from "react";
import type { OntologyEntity, OntologyRelationship } from "@/lib/metadata-types";

export function EntityGraph({
	entities,
	relationships,
	selected,
	onSelect,
}: {
	entities: OntologyEntity[];
	relationships: OntologyRelationship[];
	selected?: string;
	onSelect: (id: string) => void;
}) {
	const marker = useId();
	if (!entities.length)
		return <p className="p-5 text-muted">No entity mappings have been declared.</p>;
	const positions = new Map(
		entities.map((e, i) => [
			e.id,
			// A lone entity is centred in the 790 wide view box; the card is 300 wide.
			{
				x: entities.length === 1 ? 245 : 24 + (i % 2) * 430,
				y: 24 + Math.floor(i / 2) * 142,
			},
		]),
	);
	const height = Math.max(160, Math.ceil(entities.length / 2) * 142 + 20);
	const resolved = relationships.filter(
		(r) =>
			r.state === "declared" &&
			r.source_entity &&
			r.target_entity &&
			positions.has(r.source_entity) &&
			positions.has(r.target_entity),
	);
	return (
		<section
			aria-label="Scrollable ontology diagram"
			// biome-ignore lint/a11y/noNoninteractiveTabindex: This scroll region must support keyboard scrolling.
			tabIndex={0}
			className="overflow-x-auto rounded-lg border border-line bg-surface2 focus-visible:outline-2"
		>
			<svg
				aria-label="Entity relationship graph"
				viewBox={`0 0 790 ${height}`}
				className="mx-auto min-w-[680px] max-w-[790px] w-full"
			>
				<title>Declared ontology entities and validated relationships</title>
				<defs>
					<marker
						id={marker}
						markerWidth="8"
						markerHeight="8"
						refX="7"
						refY="3"
						orient="auto"
					>
						<path d="M0,0 L0,6 L7,3 z" fill="var(--hl)" />
					</marker>
				</defs>
				{resolved.map((r) => {
					const a = positions.get(r.source_entity ?? "");
					const b = positions.get(r.target_entity ?? "");
					if (!a || !b) return null;
					const forward = a.x < b.x;
					const sx = a.x + (forward ? 300 : 0),
						tx = b.x + (forward ? 0 : 300);
					const y = a.y + 43,
						ty = b.y + 43;
					return (
						<g key={r.id}>
							<path
								d={`M ${sx} ${y} C ${(sx + tx) / 2} ${y}, ${(sx + tx) / 2} ${ty}, ${tx} ${ty}`}
								fill="none"
								stroke="var(--hl)"
								strokeWidth="1.5"
								markerEnd={`url(#${marker})`}
							/>
							<text
								x={(sx + tx) / 2}
								y={(y + ty) / 2 - 10}
								textAnchor="middle"
								fill="var(--muted)"
								fontSize="10"
							>
								{r.name}
							</text>
						</g>
					);
				})}
				{entities.map((e) => {
					const p = positions.get(e.id);
					if (!p) return null;
					return (
						<foreignObject key={e.id} x={p.x} y={p.y} width="300" height="104">
							<button
								type="button"
								onClick={() => onSelect(e.id)}
								aria-pressed={selected === e.id}
								aria-label={`Select entity ${e.name}`}
								className={`flex h-[100px] w-full flex-col gap-1 rounded-md border px-3 py-2.5 text-left hover:border-hl ${selected === e.id ? "border-hl bg-accent-soft" : "border-line bg-surface"}`}
							>
								<span className="text-xs font-mono uppercase tracking-widest text-muted">
									{e.domain} · {e.kind ?? "kind not declared"}
								</span>
								<b className="text-[15px]">{e.name}</b>
								<span className="w-full font-mono text-xs leading-tight text-muted">
									{e.canonical_table
										? `key: ${e.key.join(", ") || "unresolved"}`
										: "Canonical table not declared"}
								</span>
							</button>
						</foreignObject>
					);
				})}
			</svg>
			<p className="border-t border-line px-3 py-2 text-xs text-muted">
				Only declared, validated relationships are drawn. Unresolved relationships remain
				listed below. Keys and cardinality describe intent, not measured data guarantees.
			</p>
		</section>
	);
}
