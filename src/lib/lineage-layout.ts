import type { LineageNode } from "./types";

export const COLUMN_WIDTH = 420;
export const ROW_HEIGHT = 92;

export interface Positioned {
	id: string;
	x: number;
	y: number;
}

/**
 * Places lineage nodes in columns by depth (sources on the left, consumers on the right) and
 * centres each column vertically around the tallest one. Pure so it can be tested without a DOM.
 */
export function layoutLineage(nodes: LineageNode[]): Positioned[] {
	const columns = new Map<number, LineageNode[]>();
	for (const node of nodes) {
		const column = columns.get(node.depth) ?? [];
		column.push(node);
		columns.set(node.depth, column);
	}
	const tallest = Math.max(1, ...[...columns.values()].map((column) => column.length));
	const positioned: Positioned[] = [];
	for (const [depth, column] of columns) {
		const sorted = [...column].sort((a, b) => a.id.localeCompare(b.id));
		const offset = ((tallest - sorted.length) * ROW_HEIGHT) / 2;
		sorted.forEach((node, index) => {
			positioned.push({
				id: node.id,
				x: depth * COLUMN_WIDTH,
				y: offset + index * ROW_HEIGHT,
			});
		});
	}
	return positioned.sort((a, b) => a.id.localeCompare(b.id));
}
