import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { JobSummary, Lineage, LineageNode } from "@/lib/types";
import { LineageMap, mapLineage } from "./lineage-map";

afterEach(cleanup);

const node = (id: string, depth: number, extra: Partial<LineageNode> = {}): LineageNode => ({
	id,
	label: id,
	kind: "table",
	namespace: null,
	tier: "silver",
	depth,
	...extra,
});
const job = { id: "ops.load", interval: "0 5 * * 1" } as JobSummary;
const lineage: Lineage = {
	root: "ops.root",
	note: "",
	nodes: [
		node("ops.root", 0),
		node("ops.raw", -1),
		node("ops.other", -1),
		node("Metabase", 1, { kind: "external", tier: null }),
	],
	edges: [
		{ source: "ops.raw", target: "ops.root", via: "ops.load" },
		{ source: "ops.root", target: "Metabase", via: null },
	],
};

it("draws the declared edges only, with the job an edge runs through between its tables", () => {
	const { boxes, lines } = mapLineage(lineage, [job]);
	const load = boxes.find((box) => box.role === "job");
	expect(load).toMatchObject({ label: "ops.load", column: -1, href: "/jobs/ops.load" });
	expect(lines.map((line) => [line.source, line.target])).toEqual([
		["ops.raw", load?.id],
		[load?.id, "ops.root"],
		["ops.root", "Metabase"],
	]);
});

it("heads the columns from source to consumer and opens only tables of the catalog", () => {
	const onOpen = vi.fn();
	const { container } = render(<LineageMap lineage={lineage} jobs={[job]} onOpen={onOpen} />);
	expect([...container.querySelectorAll(".lab")].map((item) => item.textContent)).toEqual([
		"Source",
		"Job",
		"Table",
		"Consumers",
	]);
	expect(screen.getByText("Mondays at 05:00")).toBeTruthy();
	fireEvent.click(
		screen.getByRole("button", { name: "Open ops.raw, upstream, 1 level, silver" }),
	);
	expect(onOpen).toHaveBeenCalledExactlyOnceWith("ops.raw");
	expect(screen.queryByRole("button", { name: /Metabase|ops\.root/ })).toBeNull();
	expect(screen.getByText("outside the catalog")).toBeTruthy();
	expect(screen.getByText("2 upstream · 1 downstream · 2 relationships")).toBeTruthy();
});

it("does not link a job that is not a known one, and numbers the levels when there are more", () => {
	const deep = {
		...lineage,
		nodes: [...lineage.nodes, node("ext", -2, { kind: "external" as const })],
	};
	const { container } = render(<LineageMap lineage={deep} jobs={[]} onOpen={vi.fn()} />);
	expect(screen.queryByRole("link")).toBeNull();
	expect(screen.getByText("ops.load")).toBeTruthy();
	expect([...container.querySelectorAll(".lab")].map((item) => item.textContent)).toEqual([
		"Source, level 2",
		"Source, level 1",
		"Job",
		"Table",
		"Consumers",
	]);
});
