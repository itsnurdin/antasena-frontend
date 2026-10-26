import { describe, expect, it } from "vitest";
import { formatBytes, formatCount } from "./format";
import { COLUMN_WIDTH, layoutLineage, ROW_HEIGHT } from "./lineage-layout";
import type { LineageNode } from "./types";

const node = (id: string, depth: number): LineageNode => ({
	id,
	kind: "table",
	label: id,
	namespace: null,
	tier: null,
	depth,
});

describe("layoutLineage", () => {
	it("puts sources left of the root and consumers right of it", () => {
		const placed = layoutLineage([node("src", -1), node("root", 0), node("out", 1)]);
		const x = Object.fromEntries(placed.map((p) => [p.id, p.x]));
		expect(x.src).toBe(-COLUMN_WIDTH);
		expect(x.root).toBe(0);
		expect(x.out).toBe(COLUMN_WIDTH);
	});

	it("centres a short column against the tallest one", () => {
		const placed = layoutLineage([node("root", 0), node("a", 1), node("b", 1), node("c", 1)]);
		const root = placed.find((p) => p.id === "root");
		expect(root?.y).toBe(ROW_HEIGHT); // (3 - 1) rows of padding, split top and bottom
		expect(placed.filter((p) => p.x === COLUMN_WIDTH).map((p) => p.y)).toEqual([
			0,
			ROW_HEIGHT,
			2 * ROW_HEIGHT,
		]);
	});

	it("is stable for the same input", () => {
		const nodes = [node("b", 1), node("a", 1), node("root", 0)];
		expect(layoutLineage(nodes)).toEqual(layoutLineage([...nodes].reverse()));
	});

	it("handles an empty graph", () => {
		expect(layoutLineage([])).toEqual([]);
	});
});

describe("format", () => {
	it("shows a dash for unknown values", () => {
		expect(formatCount(null)).toBe("-");
		expect(formatBytes(undefined)).toBe("-");
	});
	it("scales bytes", () => {
		expect(formatBytes(512)).toBe("512 B");
		expect(formatBytes(2048)).toBe("2.0 KB");
	});
});
