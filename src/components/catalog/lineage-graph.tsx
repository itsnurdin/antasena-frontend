"use client";

import {
	Background,
	type Edge,
	Handle,
	type Node,
	type NodeProps,
	Position,
	ReactFlow,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import Link from "next/link";
import { useMemo } from "react";
import { layoutLineage } from "@/lib/lineage-layout";
import type { Lineage, LineageNode } from "@/lib/types";

type FlowData = { node: LineageNode; root: boolean; onOpen: (id: string) => void };

function levels(count: number): string {
	return `${count} ${count === 1 ? "level" : "levels"}`;
}

/** Where a node sits relative to the dataset being viewed, in words. */
export function lineagePosition(node: LineageNode, root: boolean): string {
	if (root) return "this dataset";
	if (node.depth < 0) return `upstream, ${levels(-node.depth)}`;
	if (node.depth > 0) return `downstream, ${levels(node.depth)}`;
	return "related";
}

function describe(node: LineageNode): string {
	return node.kind === "external"
		? "outside the catalog"
		: `${node.kind.replaceAll("_", " ")} · ${node.tier || "-"}`;
}

function LineageBox({ data }: NodeProps<Node<FlowData>>) {
	const { node, root, onOpen } = data;
	const external = node.kind === "external";
	const position = lineagePosition(node, root);
	const openable = !external && !root && node.kind !== "unknown" && node.kind !== "job";
	return (
		<div
			className={`w-[240px] rounded-md border px-2.5 py-1.5 ${
				root ? "border-hl bg-accent-soft" : "border-line bg-surface"
			}`}
		>
			<Handle type="target" position={Position.Left} className="!bg-muted" />
			{node.kind === "job" ? (
				<Link
					className="block truncate text-accent underline"
					href={`/jobs/${encodeURIComponent(node.id)}`}
					aria-label={`Job ${node.id}, ${position}`}
				>
					{node.label}
				</Link>
			) : openable ? (
				<button
					type="button"
					onClick={() => onOpen(node.id)}
					className="block w-full truncate text-left font-mono text-[12px] font-semibold hover:underline"
					title={node.id}
					aria-label={`Open ${node.id}, ${position}, ${describe(node)}`}
				>
					{node.label}
				</button>
			) : (
				// Not openable: plain text, so it is neither a tab stop nor a dimmed control.
				<span
					className="block truncate font-mono text-[12px] font-semibold"
					title={node.id}
				>
					{node.label}
					<span className="sr-only">, {position}</span>
				</span>
			)}
			<div className="font-mono text-[11px] text-muted">{describe(node)}</div>
			<Handle type="source" position={Position.Right} className="!bg-muted" />
		</div>
	);
}

const NODE_TYPES = { box: LineageBox };

export function LineageGraph({
	lineage,
	onOpen,
}: {
	lineage: Lineage;
	onOpen: (id: string) => void;
}) {
	const { nodes, edges } = useMemo(() => {
		const positions = new Map(layoutLineage(lineage.nodes).map((p) => [p.id, p]));
		const flowNodes: Node<FlowData>[] = lineage.nodes.map((node) => ({
			id: node.id,
			type: "box",
			position: { x: positions.get(node.id)?.x ?? 0, y: positions.get(node.id)?.y ?? 0 },
			data: { node, root: node.id === lineage.root, onOpen },
			draggable: false,
		}));
		const flowEdges: Edge[] = lineage.edges.map((edge) => ({
			id: `${edge.source}>${edge.target}>${edge.via ?? ""}`,
			source: edge.source,
			target: edge.target,
			label: edge.via ?? undefined,
			labelStyle: { fontSize: 10, fontFamily: "var(--font-mono)", fill: "var(--ink)" },
			labelBgStyle: { fill: "var(--surface)" },
		}));
		return { nodes: flowNodes, edges: flowEdges };
	}, [lineage, onOpen]);

	const upstream = lineage.nodes.filter((node) => node.depth < 0).length;
	const downstream = lineage.nodes.filter((node) => node.depth > 0).length;
	const relationships = lineage.edges.length;

	// Read-only picture: React Flow's own node/edge focus, selection and "press delete"
	// hints are off, so the only tab stops are datasets a user can actually open.
	return (
		<figure className="flex flex-col gap-1">
			<div className="h-[380px] rounded-md border border-line bg-surface2">
				<ReactFlow
					nodes={nodes}
					edges={edges}
					nodeTypes={NODE_TYPES}
					fitView
					fitViewOptions={{ padding: 0.2 }}
					nodesConnectable={false}
					nodesFocusable={false}
					edgesFocusable={false}
					elementsSelectable={false}
					disableKeyboardA11y
					proOptions={{ hideAttribution: true }}
					aria-label="Lineage graph"
				>
					<Background gap={20} />
				</ReactFlow>
			</div>
			<figcaption className="font-mono text-[11px] text-muted">
				{upstream} upstream · {downstream} downstream · {relationships}{" "}
				{relationships === 1 ? "relationship" : "relationships"}
			</figcaption>
		</figure>
	);
}
