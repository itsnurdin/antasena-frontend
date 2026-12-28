"use client";

import { type CSSProperties, useEffect, useMemo, useRef } from "react";
import { Flow, FlowLine, FlowName, useFlowBox } from "@/components/ui/flow";
import type { OntologyEntity, OntologyRelationship } from "@/lib/metadata-types";
import { type GraphBox, layoutGraph } from "./graph-layout";

function EntityBox({
	at,
	size,
	domain,
	selected,
	onSelect,
}: {
	at: GraphBox;
	size: { width: number; height: number };
	domain: string;
	selected: boolean;
	onSelect: (id: string) => void;
}) {
	const { entity, x, y, column } = at;
	const { style, ...flow } = useFlowBox(entity.id, column);
	const own = entity.domain === domain;
	const about = own
		? [
				entity.state === "unresolved" ? "unresolved" : entity.kind,
				entity.key.length ? `key ${entity.key.join(", ")}` : null,
			]
				.filter(Boolean)
				.join(" · ")
		: "other domain";
	return (
		<g
			{...flow}
			className="flow-box"
			style={{ ...style, transformBox: "fill-box", transformOrigin: "center" }}
		>
			<title>{own ? `${entity.name} · ${about}` : `${entity.name} · ${entity.domain}`}</title>
			<rect
				className={own ? "box f" : "box"}
				x={x}
				y={y}
				{...size}
				strokeDasharray={own ? undefined : "4 3"}
				style={selected ? { stroke: "var(--hl)", strokeWidth: 3 } : undefined}
			/>
			<foreignObject x={x} y={y} {...size} className="overflow-visible">
				<button
					type="button"
					onClick={() => onSelect(entity.id)}
					aria-pressed={selected}
					className="flex h-full w-full flex-col justify-center rounded-[5px] px-2.5 pb-[3px] text-left hover:underline"
				>
					<span className="sr-only">Select entity {entity.name}</span>
					<span
						aria-hidden="true"
						className="block w-full truncate text-[13px] leading-[18px] font-medium"
					>
						{entity.name}
					</span>
					<span
						aria-hidden="true"
						className="block w-full truncate text-[12px] leading-[18px] font-medium text-muted"
					>
						{about}
					</span>
				</button>
			</foreignObject>
		</g>
	);
}

/** The entities of one domain, and the entities of other domains they are declared to point at. */
export function EntityGraph({
	domain,
	complete = true,
	entities,
	relationships,
	selected,
	onSelect,
}: {
	domain: string;
	/** Only a complete response can show that something is not declared. */
	complete?: boolean;
	/** Of every domain: a relationship can point outside its own. */
	entities: OntologyEntity[];
	relationships: OntologyRelationship[];
	selected?: string;
	onSelect: (id: string) => void;
}) {
	const frame = useRef<HTMLDivElement>(null);
	const { boxes, lines, box, width, height } = useMemo(
		() => layoutGraph(domain, entities, relationships),
		[domain, entities, relationships],
	);
	// A graph larger than its frame opens on the selected entity. Only the frame scrolls.
	const place = boxes.find((item) => item.entity.id === selected);
	const x = place?.x;
	const y = place?.y;
	useEffect(() => {
		const node = frame.current;
		if (!node || x === undefined || y === undefined) return;
		const hidden =
			x < node.scrollLeft ||
			x + box.width > node.scrollLeft + node.clientWidth ||
			y < node.scrollTop ||
			y + box.height > node.scrollTop + node.clientHeight;
		if (!hidden) return;
		node.scrollLeft = x + box.width / 2 - node.clientWidth / 2;
		node.scrollTop = y + box.height / 2 - node.clientHeight / 2;
	}, [x, y, box]);
	if (!boxes.length)
		return (
			<p className="muted">
				{complete
					? "No entity mappings have been declared."
					: "No entity mappings in this response, which is incomplete."}
			</p>
		);
	const column = (id: string) => boxes.find((item) => item.entity.id === id)?.column ?? 0;
	return (
		<Flow links={lines} steps={Math.max(0, ...boxes.map((item) => item.column))}>
			{/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form. */}
			<div
				ref={frame}
				className="gwrap max-h-[65dvh] overflow-y-auto"
				role="group"
				aria-label={`Entities of ${domain} and their relations, scrollable`}
				// biome-ignore lint/a11y/noNoninteractiveTabindex: a wide graph is scrolled with the arrow keys.
				tabIndex={0}
			>
				<svg
					className="g inline max-w-none align-baseline"
					width={width}
					height={height}
					viewBox={`0 0 ${width} ${height}`}
					aria-label="Entity relationship graph"
				>
					<title>Declared entities and validated relationships</title>
					{/* The design's quiet line colour, for the lines of this graph only. */}
					<g style={{ "--muted": "var(--ctl)" } as CSSProperties}>
						{lines.map(({ id, source, path, end }) => (
							<FlowLine key={id} id={id} path={path} step={column(source)}>
								<path
									className="edge"
									d={`M${end.x - 6} ${end.y - 4}L${end.x} ${end.y}L${end.x - 6} ${end.y + 4}`}
								/>
							</FlowLine>
						))}
					</g>
					{lines.map((line) => (
						<FlowName key={line.id} id={line.id} step={column(line.source)}>
							<text
								className="mono"
								x={line.label.x}
								y={line.label.y}
								style={{ fill: "var(--muted)" }}
							>
								{line.name}
							</text>
							<text
								className="mono"
								x={line.label.x}
								y={line.label.y + 14}
								style={{ fill: "var(--muted)" }}
							>
								{line.detail}
							</text>
						</FlowName>
					))}
					{boxes.map((at) => (
						<EntityBox
							key={at.entity.id}
							at={at}
							size={box}
							domain={domain}
							selected={at.entity.id === selected}
							onSelect={onSelect}
						/>
					))}
				</svg>
			</div>
		</Flow>
	);
}
