import { cleanup, render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, expect, it, vi } from "vitest";
import type { Lineage, LineageNode } from "@/lib/types";
import { LineageGraph } from "./lineage-graph";
import { lineagePosition } from "./lineage-position";

const flow = vi.hoisted(() => ({ props: {} as Record<string, unknown> }));
vi.mock("@xyflow/react", () => ({
	Background: () => null,
	Controls: () => null,
	Handle: () => null,
	Position: { Left: "left", Right: "right" },
	ReactFlow: (props: {
		nodes: { id: string; data: unknown }[];
		nodeTypes: { box: ComponentType<{ data: unknown }> };
	}) => {
		flow.props = props;
		return (
			<div>
				{props.nodes.map((node) => (
					<props.nodeTypes.box key={node.id} data={node.data} />
				))}
			</div>
		);
	},
}));
afterEach(cleanup);

function node(id: string, depth: number, extra: Partial<LineageNode> = {}): LineageNode {
	return {
		id,
		label: id.split(".")[1] ?? id,
		kind: "table",
		namespace: null,
		tier: "gold",
		depth,
		...extra,
	};
}

const lineage: Lineage = {
	root: "ops.root",
	note: "",
	nodes: [
		node("ops.root", 0),
		node("ops.raw", -2, { kind: "view", tier: null }),
		node("ops.daily", 1, { kind: "materialized_view" }),
		node("ops.monthly", 3),
		node("ext.feed", -1, { kind: "external", tier: null }),
		node("ops.mystery", 2, { kind: "unknown" }),
	],
	edges: [
		{ source: "ops.raw", target: "ops.root", via: null },
		{ source: "ops.root", target: "ops.daily", via: null },
	],
};

it("describes position relative to the viewed dataset", () => {
	expect(lineagePosition(node("a", 0), true)).toBe("this dataset");
	expect(lineagePosition(node("a", -1), false)).toBe("upstream, 1 level");
	expect(lineagePosition(node("a", 3), false)).toBe("downstream, 3 levels");
});

it("keeps React Flow's own focus, selection and delete hints off the read-only graph", () => {
	render(<LineageGraph lineage={lineage} onOpen={vi.fn()} />);
	expect(flow.props).toMatchObject({
		nodesFocusable: false,
		edgesFocusable: false,
		elementsSelectable: false,
		disableKeyboardA11y: true,
		nodesConnectable: false,
		"aria-label": "Lineage graph",
	});
});

it("makes only openable datasets tab stops, each with a full spoken label", () => {
	const onOpen = vi.fn();
	render(<LineageGraph lineage={lineage} onOpen={onOpen} />);
	const names = screen
		.getAllByRole("button", { name: /^Open/ })
		.map((button) => button.getAttribute("aria-label"));
	expect(names).toEqual([
		"Open ops.raw, upstream, 2 levels, view · -",
		"Open ops.daily, downstream, 1 level, materialized view · gold",
		"Open ops.monthly, downstream, 3 levels, table · gold",
	]);
	screen.getByRole("button", { name: /^Open ops\.daily,/ }).click();
	expect(onOpen).toHaveBeenCalledExactlyOnceWith("ops.daily");
	// Root, external and unknown nodes are text with their position for screen readers.
	expect(screen.getByText(", this dataset")).toBeTruthy();
	expect(screen.getByText(", upstream, 1 level")).toBeTruthy();
	expect(screen.getByText(", downstream, 2 levels")).toBeTruthy();
});

it("summarises the graph in a caption", () => {
	render(<LineageGraph lineage={lineage} onOpen={vi.fn()} />);
	const figure = screen.getByRole("figure");
	expect(figure.querySelector("figcaption > span")?.textContent).toBe(
		"2 upstream · 3 downstream · 2 relationships",
	);
	cleanup();
	render(
		<LineageGraph
			lineage={{ ...lineage, nodes: [node("ops.root", 0)], edges: lineage.edges.slice(0, 1) }}
			onOpen={vi.fn()}
		/>,
	);
	expect(screen.getByRole("figure").textContent).toContain(
		"0 upstream · 0 downstream · 1 relationship",
	);
});

it("labels a job node link with its position", () => {
	render(
		<LineageGraph
			lineage={{
				...lineage,
				nodes: [node("ops.root", 0), node("ops/load", -1, { kind: "job" })],
			}}
			onOpen={vi.fn()}
		/>,
	);
	const link = screen.getByRole("link", { name: "Job ops/load, upstream, 1 level" });
	expect(link.getAttribute("href")).toBe("/jobs/ops%2Fload");
});
