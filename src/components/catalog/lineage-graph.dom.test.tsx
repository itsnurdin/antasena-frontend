import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import type { Lineage } from "@/lib/types";
import { LineageGraph } from "./lineage-graph";

// The real React Flow (no mock): checks the rendered DOM, not only the props we pass.
beforeAll(() => {
	globalThis.ResizeObserver ??= class {
		observe() {}
		unobserve() {}
		disconnect() {}
	} as unknown as typeof ResizeObserver;
	globalThis.DOMMatrixReadOnly ??= class {
		m22 = 1;
	} as unknown as typeof DOMMatrixReadOnly;
});
afterEach(cleanup);

const lineage: Lineage = {
	root: "ops.root",
	note: "",
	nodes: [
		{ id: "ops.root", label: "root", kind: "table", namespace: null, tier: null, depth: 0 },
		{ id: "ops.raw", label: "raw", kind: "table", namespace: null, tier: null, depth: -1 },
	],
	edges: [{ source: "ops.raw", target: "ops.root", via: null }],
};

it("renders nodes and edges without their own tab stops or delete instructions", async () => {
	const { container } = render(<LineageGraph lineage={lineage} onOpen={vi.fn()} />);
	await waitFor(() => expect(container.querySelectorAll(".react-flow__node")).toHaveLength(2));
	for (const element of container.querySelectorAll(".react-flow__node, .react-flow__edge")) {
		expect(element.getAttribute("tabindex")).not.toBe("0");
		expect(element.getAttribute("aria-describedby")).toBeNull();
	}
	// React Flow keeps its "press delete" hints as display:none text. They are spoken only
	// when referenced by aria-describedby, and nothing references them now.
	const hints = [...container.querySelectorAll<HTMLElement>("[id^='react-flow__']")].filter(
		(element) => /Press delete/i.test(element.textContent ?? ""),
	);
	expect(hints.length).toBeGreaterThan(0);
	for (const hint of hints) {
		expect(hint.style.display).toBe("none");
		expect(container.querySelector(`[aria-describedby~="${hint.id}"]`)).toBeNull();
	}
	expect(container.querySelector("[aria-live]")).toBeNull();
	const stops = [...container.querySelectorAll<HTMLElement>("button, a[href], [tabindex='0']")];
	expect(
		stops.map((element) => element.getAttribute("aria-label") ?? element.textContent),
	).toEqual([
		"Open ops.raw, upstream, 1 level, table · -",
		"Zoom In",
		"Zoom Out",
		"Fit View",
		"Pause motion",
	]);
});
