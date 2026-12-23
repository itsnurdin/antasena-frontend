"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import { Flow, FlowLine, FlowName, useFlowBox } from "@/components/ui/flow";
import { layoutEntities, NODE_HEIGHT, NODE_WIDTH } from "@/lib/entity-layout";
import type { OntologyEntity, OntologyRelationship } from "@/lib/metadata-types";

function shorten(text: string): string {
	return text.length > 22 ? `${text.slice(0, 21)}…` : text;
}

function EntityBox({
	entity,
	column,
	selected,
	onSelect,
}: {
	entity: OntologyEntity;
	column: number;
	selected: boolean;
	onSelect: (id: string) => void;
}) {
	return (
		<button
			type="button"
			{...useFlowBox(entity.id, column)}
			onClick={() => onSelect(entity.id)}
			aria-pressed={selected}
			aria-label={`Select entity ${entity.name}`}
			className={`flow-box flex h-full w-full flex-col justify-center gap-0.5 rounded-md border px-3 text-left hover:border-accent ${selected ? "border-accent bg-accent-soft" : "border-line bg-surface"}`}
		>
			<b className="w-full truncate text-[15px]">{entity.name}</b>
			<span className="w-full truncate text-xs text-muted">
				{entity.kind ? `${entity.kind} · ${entity.domain}` : entity.domain}
			</span>
		</button>
	);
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
	const frame = useRef<HTMLElement>(null);
	const { positions, edges, width, height } = useMemo(
		() => layoutEntities(entities, relationships),
		[entities, relationships],
	);
	// A map larger than its frame opens on the selected entity. Only the frame scrolls.
	const place = positions.get(selected ?? "");
	const x = place?.x;
	const y = place?.y;
	useEffect(() => {
		const node = frame.current;
		if (!node || x === undefined || y === undefined) return;
		const hidden =
			x < node.scrollLeft ||
			x + NODE_WIDTH > node.scrollLeft + node.clientWidth ||
			y < node.scrollTop ||
			y + NODE_HEIGHT > node.scrollTop + node.clientHeight;
		if (!hidden) return;
		node.scrollLeft = x + NODE_WIDTH / 2 - node.clientWidth / 2;
		node.scrollTop = y + NODE_HEIGHT / 2 - node.clientHeight / 2;
	}, [x, y]);
	if (!entities.length)
		return <p className="p-5 text-muted">No entity mappings have been declared.</p>;
	const column = (id: string) => positions.get(id)?.column ?? 0;
	const steps = Math.max(...[...positions.values()].map((p) => p.column));
	return (
		<Flow links={edges} steps={steps}>
			<section
				ref={frame}
				aria-label="Scrollable ontology diagram"
				// biome-ignore lint/a11y/noNoninteractiveTabindex: This scroll region must support keyboard scrolling.
				tabIndex={0}
				className="max-h-[50dvh] overflow-auto rounded-lg border border-line bg-surface2 focus-visible:outline-2"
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
							markerUnits="userSpaceOnUse"
							viewBox="0 0 8 8"
							markerWidth="12"
							markerHeight="12"
							refX="7"
							refY="3"
							orient="auto"
						>
							<path d="M0,0 L0,6 L7,3 z" fill="var(--muted)" />
						</marker>
					</defs>
					{edges.map(({ id, source, path }) => (
						<FlowLine
							key={id}
							id={id}
							path={path}
							step={column(source)}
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
								className="overflow-visible"
							>
								<EntityBox
									entity={e}
									column={p.column}
									selected={selected === e.id}
									onSelect={onSelect}
								/>
							</foreignObject>
						);
					})}
					{edges.map((edge) => (
						<FlowName key={edge.id} id={edge.id} step={column(edge.source)}>
							<text
								x={edge.x}
								y={edge.y}
								textAnchor="middle"
								fill="var(--ink)"
								stroke="var(--surface2)"
								strokeWidth="5"
								paintOrder="stroke"
								fontSize="11"
								fontFamily="var(--font-sans)"
							>
								<title>{edge.name}</title>
								{shorten(edge.name)}
							</text>
						</FlowName>
					))}
				</svg>
			</section>
		</Flow>
	);
}
