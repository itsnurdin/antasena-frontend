import type { LineageNode } from "@/lib/types";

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
