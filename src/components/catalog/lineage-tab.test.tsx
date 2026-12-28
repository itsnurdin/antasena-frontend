import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ApiError, catalogApi } from "@/lib/api";
import type { Lineage } from "@/lib/types";
import { LineageTab } from "./lineage-tab";

vi.mock("@/lib/api", () => ({
	catalogApi: { lineage: vi.fn() },
	jobsApi: { list: async () => [] },
	ApiError: class ApiError extends Error {
		constructor(
			readonly status: number,
			message: string,
		) {
			super(message);
		}
	},
}));
vi.mock("./lineage-graph", () => ({ LineageGraph: () => <p>Graph rendered</p> }));

const preview: Lineage = {
	root: "sample.root",
	source: "morax_preview",
	status: "partial",
	nodes: [
		{
			id: "sample.root",
			label: "root",
			kind: "table",
			depth: 0,
			namespace: "fixture",
			tier: "silver",
		},
		{
			id: "sample.input",
			label: "input",
			kind: "table",
			depth: -1,
			namespace: "fixture",
			tier: "bronze",
		},
		{
			id: "sample.missing",
			label: "missing",
			kind: "external",
			depth: 1,
			namespace: null,
			tier: null,
		},
	],
	edges: [
		{ source: "sample.input", target: "sample.root", via: "sample.job" },
		{ source: "sample.root", target: "sample.missing", via: null },
	],
	note: "Fixture only",
};

function show() {
	const client = new QueryClient();
	const onOpen = vi.fn();
	render(
		<QueryClientProvider client={client}>
			<LineageTab id={preview.root} onOpen={onOpen} />
		</QueryClientProvider>,
	);
	return onOpen;
}

afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

it("labels a partial preview and navigates verified dataset and producer links", async () => {
	vi.mocked(catalogApi.lineage).mockResolvedValue(preview);
	const open = show();
	expect(await screen.findByText("Preview of declared definitions")).toBeTruthy();
	expect(screen.getByText("Partial lineage within this depth.")).toBeTruthy();
	fireEvent.click(screen.getByText("Browse upstream and downstream relationships"));
	fireEvent.click(screen.getByRole("button", { name: "sample.input" }));
	expect(open).toHaveBeenCalledWith("sample.input");
	expect(screen.getByRole("link", { name: "sample.job" }).getAttribute("href")).toBe(
		"/jobs/sample.job",
	);
	expect(screen.queryByRole("button", { name: "sample.missing" })).toBeNull();
	fireEvent.change(screen.getByLabelText("Depth"), { target: { value: "2" } });
	expect(catalogApi.lineage).toHaveBeenLastCalledWith("sample.root", 2);
});

it("expands the graph into a dialog and closes it again", async () => {
	vi.mocked(catalogApi.lineage).mockResolvedValue(preview);
	show();
	fireEvent.click(await screen.findByRole("button", { name: "Expand graph" }));
	const dialog = screen.getByRole("dialog", { name: "Lineage of sample.root" });
	expect(dialog.hasAttribute("open")).toBe(true);
	expect(await screen.findByText("Graph rendered")).toBeTruthy();
	expect(dialog.textContent).toContain("Preview of declared definitions");
	expect(dialog.textContent).toContain(preview.note);
	fireEvent.click(screen.getByRole("button", { name: "Close" }));
	await waitFor(() => expect(screen.queryByText("Graph rendered")).toBeNull());
	expect(screen.getByLabelText("Lineage graph")).toBeTruthy();
});

it("distinguishes unavailable service lineage from an empty preview", async () => {
	vi.mocked(catalogApi.lineage).mockResolvedValue({
		...preview,
		source: "metadata_service",
		status: "unavailable",
		edges: [],
	});
	show();
	expect(await screen.findByText("Service lineage unavailable")).toBeTruthy();
	expect(screen.queryByText("No relationships returned for this dataset and depth.")).toBeNull();
});

it("allows retry after a timeout and shows an empty result distinctly", async () => {
	vi.mocked(catalogApi.lineage)
		.mockRejectedValueOnce(new Error("fixture timeout"))
		.mockResolvedValue({
			...preview,
			status: "available",
			edges: [],
		});
	show();
	expect(await screen.findByRole("alert")).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Retry lineage" }));
	expect(
		await screen.findByText("No relationships returned for this dataset and depth."),
	).toBeTruthy();
});

it.each([
	[403, "Your current permissions do not allow access to this lineage."],
	[401, "Your session has expired. Sign in again to continue."],
])("shows an access message without a retry on HTTP %i", async (status, text) => {
	vi.mocked(catalogApi.lineage).mockRejectedValue(new ApiError(status, "raw detail"));
	show();
	const alert = await screen.findByRole("alert");
	expect(alert.textContent).toBe(`Lineage unavailable${text}`);
	expect(screen.queryByRole("button", { name: "Retry lineage" })).toBeNull();
});

it("keeps the depth in reach while a depth loads and after it failed", async () => {
	vi.mocked(catalogApi.lineage)
		.mockResolvedValueOnce(preview)
		.mockImplementationOnce(() => new Promise((_, fail) => setTimeout(fail, 20)))
		.mockResolvedValue({ ...preview, status: "unavailable" });
	show();
	await screen.findByRole("table", { name: "Lineage relationships", hidden: true });
	const depth = screen.getByLabelText("Depth");
	depth.focus();
	fireEvent.change(depth, { target: { value: "6" } });
	expect(await screen.findByText("Loading lineage…")).toBeTruthy();
	expect(document.activeElement).toBe(depth);
	expect(await screen.findByRole("alert")).toBeTruthy();
	expect(document.activeElement).toBe(depth);
	fireEvent.change(depth, { target: { value: "1" } });
	expect(await screen.findByText("Service lineage unavailable")).toBeTruthy();
	expect(screen.getByLabelText("Depth")).toBe(depth);
	// The reason the service gave, and nothing to browse or expand.
	expect(screen.getByText("Fixture only")).toBeTruthy();
	expect(screen.queryByRole("button", { name: "Expand graph" })).toBeNull();
	expect(screen.queryByText("Browse upstream and downstream relationships")).toBeNull();
});
