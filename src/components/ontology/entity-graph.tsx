"use client";

import { useId } from "react";
import { drawable, layoutEntities, NODE_HEIGHT, NODE_WIDTH } from "@/lib/entity-layout";
import type { OntologyEntity, OntologyRelationship } from "@/lib/metadata-types";

function shorten(text: string): string {
	return text.length > 22 ? `${text.slice(0, 21)}…` : text;
}

/** How entities connect. Worth showing only when `drawable` finds something to draw. */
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
	const { positions, width, height } = layoutEntities(entities, relationships);
	const pairs = new Map<string, number>();
	const edges = drawable(entities, relationships).flatMap((r) => {
		const a = positions.get(r.source_entity ?? "");
		const b = positions.get(r.target_entity ?? "");
		// An entity related to itself has no line to draw; the list below still names it.
		if (!a || !b || a === b) return [];
		const forward = a.x < b.x;
		const sx = a.x + (forward ? NODE_WIDTH : 0);
		const tx = b.x + (forward ? 0 : NODE_WIDTH);
		// Several relationships between the same two entities run side by side.
		const pair = `${r.source_entity}>${r.target_entity}`;
		const nth = pairs.get(pair) ?? 0;
		pairs.set(pair, nth + 1);
		const shift = nth * 18 + (forward ? 0 : 24);
		const sy = a.y + NODE_HEIGHT / 2 + shift;
		const ty = b.y + NODE_HEIGHT / 2 + shift;
		const bend = forward ? 70 : -70;
		return [
			{
				r,
				path: `M ${sx} ${sy} C ${sx + bend} ${sy}, ${tx - bend} ${ty}, ${tx} ${ty}`,
				x: (sx + tx) / 2,
				y: (sy + ty) / 2 - 6,
			},
		];
	});
	return (
		<section
			aria-label="Scrollable ontology diagram"
			// biome-ignore lint/a11y/noNoninteractiveTabindex: This scroll region must support keyboard scrolling.
			tabIndex={0}
			className="overflow-x-auto rounded-lg border border-line bg-surface2 focus-visible:outline-2"
		>
			<svg
				aria-label="Entity relationship graph"
				width={width}
				height={height}
				viewBox={`0 0 ${width} ${height}`}
				className="mx-auto block"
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
						<path d="M0,0 L0,6 L7,3 z" fill="var(--muted)" />
					</marker>
				</defs>
				{edges.map(({ r, path }) => (
					<path
						key={r.id}
						d={path}
						fill="none"
						stroke="var(--muted)"
						strokeWidth="1.5"
						markerEnd={`url(#${marker})`}
					/>
				))}
				{entities.map((e) => {
					const p = positions.get(e.id);
					if (!p) return null;
					return (
						<foreignObject
							key={e.id}
							x={p.x}
							y={p.y}
							width={NODE_WIDTH}
							height={NODE_HEIGHT}
						>
							<button
								type="button"
								onClick={() => onSelect(e.id)}
								aria-pressed={selected === e.id}
								aria-label={`Select entity ${e.name}`}
								className={`flex h-full w-full flex-col justify-center gap-0.5 rounded-md border px-3 text-left hover:border-accent ${selected === e.id ? "border-accent bg-accent-soft" : "border-line bg-surface"}`}
							>
								<b className="w-full truncate text-[15px]">{e.name}</b>
								<span className="w-full truncate text-xs text-muted">
									{e.kind ? `${e.kind} · ${e.domain}` : e.domain}
								</span>
							</button>
						</foreignObject>
					);
				})}
				{edges.map(({ r, x, y }) => (
					<text
						key={r.id}
						x={x}
						y={y}
						textAnchor="middle"
						fill="var(--ink)"
						stroke="var(--surface2)"
						strokeWidth="5"
						paintOrder="stroke"
						fontSize="11"
						fontFamily="var(--font-mono)"
					>
						<title>{r.name}</title>
						{shorten(r.name)}
					</text>
				))}
			</svg>
		</section>
	);
}
