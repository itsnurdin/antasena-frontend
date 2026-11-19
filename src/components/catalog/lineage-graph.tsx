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

function LineageBox({ data }: NodeProps<Node<FlowData>>) {
	const { node, root, onOpen } = data;
	const external = node.kind === "external";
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
				>
					{node.label}
				</Link>
			) : (
				<button
					type="button"
					disabled={external || node.kind === "unknown" || root}
					onClick={() => onOpen(node.id)}
					className="block w-full truncate text-left font-mono text-[12px] font-semibold enabled:hover:underline"
					title={node.id}
				>
					{node.label}
				</button>
			)}
			<div className="font-mono text-[11px] text-muted">
				{external
					? "outside the catalog"
					: `${node.kind.replace("_", " ")} · ${node.tier || "-"}`}
			</div>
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

	return (
		<div className="h-[380px] rounded-md border border-line bg-surface2">
			<ReactFlow
				nodes={nodes}
				edges={edges}
				nodeTypes={NODE_TYPES}
				fitView
				fitViewOptions={{ padding: 0.2 }}
				nodesConnectable={false}
				proOptions={{ hideAttribution: true }}
				aria-label="Lineage graph"
			>
				<Background gap={20} />
			</ReactFlow>
		</div>
	);
}
