// @vitest-environment happy-dom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { CoverageView } from "./coverage-view";
import { GuidelinesView } from "./guidelines-view";
import { RoadmapView } from "./roadmap-view";

afterEach(cleanup);

it("keeps the limits of definitions, the local preview and requests in the guidelines", () => {
	render(<GuidelinesView />);
	for (const name of [
		"Read definitions and evidence separately",
		"Local preview",
		"Requests are records",
	])
		expect(screen.getByRole("heading", { name })).toBeTruthy();
	expect(
		screen.getByText(/never deploys a job, changes a dataset or grants access/),
	).toBeTruthy();
	expect(screen.queryByText("Sample")).toBeNull();
});

it.each([
	["Roadmap", RoadmapView],
	["Coverage", CoverageView],
])("marks %s as sample, once", (_name, View) => {
	render(<View />);
	expect(screen.getAllByText("Sample")).toHaveLength(1);
});
