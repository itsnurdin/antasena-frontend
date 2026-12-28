"use client";

import Link from "next/link";
import { type CSSProperties, useEffect, useMemo, useRef } from "react";
import { Flow, FlowLine, useFlowBox } from "@/components/ui/flow";
import { describeCron } from "@/lib/cron";
import type { JobSummary, Lineage, LineageNode } from "@/lib/types";
import { kindLabel } from "./facts";
import { lineagePosition } from "./lineage-position";

const W = 146;
const H = 54;
const GAP_X = 20;
const GAP_Y = 16;
const PAD = 12;
const HEAD = 28;

type Role = "source" | "job" | "table" | "consumer";
const TONES: Record<Role, string> = {
	source: "c0",
	job: "fill-warn-soft stroke-warn",
	table: "c2 f",
	consumer: "stroke-[var(--ctl)]",
};
const PORTS: Record<Role, string> = {
	source: "fill-info",
	job: "fill-warn",
	table: "fill-accent",
	consumer: "fill-muted",
};

interface Box {
	id: string;
	/** Tables sit on the even columns, the job that writes one on the odd column before it. */
	column: number;
	role: Role;
	label: string;
	detail: string;
	/** Said by a screen reader after the name. */
	position: string;
	/** The job page, when the job is known. */
	href?: string;
	/** The table this box opens. */
	opens?: string;
}
interface Line {
	id: string;
	source: string;
	target: string;
}

/** Only what the lineage states: its nodes, its edges, and the job an edge says it runs through. */
export function mapLineage(
	lineage: Lineage,
	jobs: JobSummary[] | undefined,
): { boxes: Box[]; lines: Line[] } {
	const boxes = new Map<string, Box>();
	const lines = new Map<string, Line>();
	const job = (id: string, label: string, column: number, position: string, key: string) => {
		const known = jobs?.find((item) => item.id === id || item.id === label);
		boxes.set(key, {
			id: key,
			column,
			role: "job",
			label,
			detail: describeCron(known?.interval) ?? known?.interval ?? "job",
			position,
			href: known ? `/jobs/${encodeURIComponent(known.id)}` : undefined,
		});
	};
	const place = (node: LineageNode) => {
		const root = node.id === lineage.root;
		const position = lineagePosition(node, root);
		if (node.kind === "job") return job(node.id, node.label, node.depth * 2, position, node.id);
		const outside = node.kind === "external";
		boxes.set(node.id, {
			id: node.id,
			column: node.depth * 2,
			role: root ? "table" : node.depth < 0 ? "source" : "consumer",
			// The table's own name leads; the database is in the title of the page's record.
			label: root ? node.label.slice(node.label.indexOf(".") + 1) : node.label,
			detail: outside ? "outside the catalog" : node.tier || kindLabel(node.kind),
			position,
			opens: root || outside || node.kind === "unknown" ? undefined : node.id,
		});
	};
	for (const node of lineage.nodes) place(node);
	const connect = (source: string, target: string) => {
		const id = `${source} > ${target}`;
		lines.set(id, { id, source, target });
	};
	for (const edge of lineage.edges) {
		const target = boxes.get(edge.target);
		if (!target || !boxes.has(edge.source)) continue;
		if (!edge.via) {
			connect(edge.source, edge.target);
			continue;
		}
		const key = `via ${edge.via} ${target.column}`;
		if (!boxes.has(key))
			job(edge.via, edge.via, target.column - 1, `writes ${edge.target}`, key);
		connect(edge.source, key);
		connect(key, edge.target);
	}
	return { boxes: [...boxes.values()], lines: [...lines.values()] };
}

function heading(boxes: Box[], level: number, levels: number): string {
	if (boxes.some((box) => box.role === "table")) return "Table";
	if (boxes.every((box) => box.role === "job")) return "Job";
	const name = boxes[0].column < 0 ? "Source" : "Consumers";
	return levels > 1 ? `${name}, level ${level}` : name;
}

function BoxText({ box, onOpen }: { box: Box; onOpen: (id: string) => void }) {
	const name = box.href
		? `Job ${box.label}, ${box.position}`
		: box.opens
			? `Open ${box.opens}, ${box.position}, ${box.detail}`
			: null;
	// A box that opens something is read by that name, not by its shortened lines.
	const text = (
		<>
			{name ? <span className="sr-only">{name}</span> : null}
			<span
				aria-hidden={Boolean(name)}
				className="block truncate text-[13px] leading-[18px] font-medium"
			>
				{box.label}
			</span>
			<span aria-hidden={Boolean(name)} className="block truncate text-[12px] leading-[18px]">
				{box.detail}
			</span>
		</>
	);
	const look = "block h-full w-full rounded-[5px] pt-[9px] pr-1.5 pl-3 text-left text-ink";
	if (box.href)
		return (
			<Link href={box.href} className={`${look} hover:underline`}>
				{text}
			</Link>
		);
	if (box.opens)
		return (
			<button
				type="button"
				className={`${look} hover:underline`}
				onClick={() => onOpen(box.opens as string)}
			>
				{text}
			</button>
		);
	return (
		<div className={look}>
			{text}
			<span className="sr-only">{box.position}</span>
		</div>
	);
}

function MapBox({
	box,
	x,
	y,
	step,
	fed,
	onOpen,
}: {
	box: Box;
	x: number;
	y: number;
	step: number;
	/** A line arrives at this box. */
	fed: boolean;
	onOpen: (id: string) => void;
}) {
	const { style, ...flow } = useFlowBox(box.id, step);
	return (
		<g
			{...flow}
			className="flow-box"
			style={{ ...style, transformBox: "fill-box", transformOrigin: "center" }}
		>
			<title>
				{box.label} · {box.detail}
			</title>
			<rect className={`box ${TONES[box.role]}`} x={x} y={y} width={W} height={H} />
			<foreignObject x={x} y={y} width={W} height={H} className="overflow-visible">
				<BoxText box={box} onOpen={onOpen} />
			</foreignObject>
			{fed ? <circle className={PORTS[box.role]} cx={x} cy={y + H / 2} r={3} /> : null}
		</g>
	);
}

/** Lineage as columns from source to consumer, with the open table marked. */
export function LineageMap({
	lineage,
	jobs,
	onOpen,
}: {
	lineage: Lineage;
	/** The known jobs, for their schedule and link. */
	jobs?: JobSummary[];
	onOpen: (id: string) => void;
}) {
	const view = useMemo(() => {
		const { boxes, lines } = mapLineage(lineage, jobs);
		const keys = [...new Set(boxes.map((box) => box.column))].sort((a, b) => a - b);
		const columns = keys.map((key) => boxes.filter((box) => box.column === key));
		const rows = Math.max(1, ...columns.map((column) => column.length));
		const inner = rows * H + (rows - 1) * GAP_Y;
		const center = Math.max(0, keys.indexOf(0));
		const at = new Map<string, { x: number; y: number; step: number }>();
		columns.forEach((column, index) => {
			const top =
				PAD + HEAD + (inner - (column.length * H + (column.length - 1) * GAP_Y)) / 2;
			column.forEach((box, row) => {
				at.set(box.id, {
					x: PAD + index * (W + GAP_X),
					y: top + row * (H + GAP_Y),
					step: Math.abs(index - center),
				});
			});
		});
		const tables = columns.map((column) => column.some((box) => box.role !== "job"));
		const headings = columns.map((column, index) => {
			const before = index < center;
			const from = before ? 0 : center + 1;
			const to = before ? center : columns.length;
			const far = before ? tables.slice(index, center) : tables.slice(center + 1, index + 1);
			return heading(
				column,
				far.filter(Boolean).length,
				tables.slice(from, to).filter(Boolean).length,
			);
		});
		return {
			boxes,
			lines,
			at,
			headings,
			center,
			steps: Math.max(center, columns.length - 1 - center),
			width: PAD * 2 + columns.length * W + (columns.length - 1) * GAP_X,
			height: PAD * 2 + HEAD + inner,
		};
	}, [lineage, jobs]);

	// A map wider than the panel starts at the open table, not at the furthest source.
	const box = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const node = box.current;
		if (!node) return;
		const middle = PAD + view.center * (W + GAP_X) + W / 2;
		node.scrollLeft = (middle / view.width) * node.scrollWidth - node.clientWidth / 2;
	}, [view]);

	const upstream = lineage.nodes.filter((node) => node.depth < 0).length;
	const downstream = lineage.nodes.filter((node) => node.depth > 0).length;
	const relationships = lineage.edges.length;
	return (
		<Flow
			links={view.lines}
			steps={view.steps}
			caption={
				<span>
					{upstream} upstream · {downstream} downstream · {relationships}{" "}
					{relationships === 1 ? "relationship" : "relationships"}
				</span>
			}
		>
			{/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form. */}
			<div
				ref={box}
				className="gwrap"
				role="group"
				aria-label="Lineage graph"
				// biome-ignore lint/a11y/noNoninteractiveTabindex: a wide map is scrolled with the arrow keys.
				tabIndex={0}
			>
				<svg
					className="g block h-auto w-full"
					style={{ minWidth: Math.round(view.width * 0.8), maxWidth: view.width }}
					viewBox={`0 0 ${view.width} ${view.height}`}
				>
					<title>Lineage</title>
					{view.headings.map((text, index) => (
						<text
							key={PAD + index * (W + GAP_X)}
							className="lab"
							x={PAD + index * (W + GAP_X)}
							y={PAD + 10}
						>
							{text}
						</text>
					))}
					{/* The design's quiet line colour, for the lines of this map only. */}
					<g style={{ "--muted": "var(--ctl)" } as CSSProperties}>
						{view.lines.map((line) => {
							const from = view.at.get(line.source);
							const to = view.at.get(line.target);
							if (!from || !to) return null;
							const x = from.x + W;
							const y = from.y + H / 2;
							const bend = Math.max(GAP_X / 2, (to.x - x) / 2);
							const end = to.y + H / 2;
							return (
								<FlowLine
									key={line.id}
									id={line.id}
									step={Math.min(from.step, to.step)}
									path={`M${x} ${y}C${x + bend} ${y} ${to.x - bend} ${end} ${to.x} ${end}`}
								/>
							);
						})}
					</g>
					{view.boxes.map((item) => {
						const place = view.at.get(item.id);
						return place ? (
							<MapBox
								key={item.id}
								box={item}
								{...place}
								fed={view.lines.some((line) => line.target === item.id)}
								onOpen={onOpen}
							/>
						) : null;
					})}
				</svg>
			</div>
		</Flow>
	);
}
