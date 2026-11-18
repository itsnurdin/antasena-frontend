import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { LocalHelpPanel } from "./local-help";

const route = vi.hoisted(() => ({ path: "/catalog", params: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
	usePathname: () => route.path,
	useSearchParams: () => route.params,
}));
const close = vi.fn();
const ai = vi.fn();
const pause = vi.fn();
const panel = (paused = false) => (
	<LocalHelpPanel close={close} openAi={ai} paused={paused} togglePause={pause} />
);
beforeEach(() => {
	route.path = "/catalog";
	route.params = new URLSearchParams();
	vi.stubGlobal("fetch", vi.fn());
});
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	vi.unstubAllGlobals();
});

it("provides built-in topics and shortcuts without network or AI calls", () => {
	render(panel());
	expect(screen.getByText("Built-in local help")).toBeTruthy();
	expect(screen.getByText("Explain catalog fields")).toBeTruthy();
	expect(screen.getByText("Understand job states")).toBeTruthy();
	expect(screen.getByRole("link", { name: "Runs" }).getAttribute("href")).toBe("/runs");
	expect(fetch).not.toHaveBeenCalled();
	expect(ai).not.toHaveBeenCalled();
	expect(document.activeElement).toBe(screen.getByRole("dialog"));
});

it("tracks the selected dataset locally and removes stale links on navigation", () => {
	route.params = new URLSearchParams({ table: "db.first" });
	const { rerender } = render(panel());
	expect(screen.getByRole("link", { name: "Inspect these columns" }).getAttribute("href")).toBe(
		"/catalog?table=db.first&tab=columns",
	);
	route.params = new URLSearchParams({ table: "db.second" });
	rerender(panel());
	expect(screen.queryByText("Selected dataset: db.first")).toBeNull();
	expect(screen.getByRole("link", { name: "Explore this lineage" }).getAttribute("href")).toBe(
		"/catalog?table=db.second&tab=lineage",
	);
	route.path = "/runs";
	rerender(panel());
	expect(screen.queryByRole("link", { name: "Inspect these columns" })).toBeNull();
	expect(screen.getByText(/Some history windows/)).toBeTruthy();
	expect(fetch).not.toHaveBeenCalled();
});

it("offers a job-history anchor without assuming a dataset has a matching job", () => {
	route.path = "/jobs/ops.job";
	const { rerender } = render(panel());
	expect(
		screen.getByRole("link", { name: "Execution history for ops.job" }).getAttribute("href"),
	).toBe("/jobs/ops.job#execution-history");
	route.path = "/jobs/new";
	rerender(panel());
	expect(screen.queryByText(/Execution history for/)).toBeNull();
	expect(screen.getByText(/A saved request never deploys/)).toBeTruthy();
});

it.each(["//outside.test", "a.b&tab=usage", "<script>", "a".repeat(300)])(
	"ignores unsafe or oversized selected identifiers",
	(value) => {
		route.params = new URLSearchParams({ table: value });
		render(panel());
		expect(screen.queryByText(/Selected dataset:/)).toBeNull();
		expect(screen.queryByRole("link", { name: "Inspect these columns" })).toBeNull();
	},
);

it.each(["/jobs/bad%escape", "/jobs/a%2Fb"])("handles invalid job identifiers", (path) => {
	route.path = path;
	render(panel());
	expect(screen.queryByText(/Execution history for/)).toBeNull();
});

it.each(["/ontology", "/glossary", "/products", "/home"])(
	"provides page guidance on %s",
	(path) => {
		route.path = path;
		render(panel());
		expect(screen.getByRole("region", { name: "Help for this page" }).textContent).toMatch(
			path === "/home" ? /Explore the catalog/ : /source declarations/,
		);
	},
);

it("supports pause, explicit AI switching, Escape and close", () => {
	const { rerender } = render(panel());
	fireEvent.click(screen.getByRole("button", { name: "Pause all Lil Nurdin animations" }));
	expect(pause).toHaveBeenCalledOnce();
	rerender(panel(true));
	expect(screen.getByRole("button", { name: "Resume all Lil Nurdin animations" })).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "AI chat" }));
	expect(ai).toHaveBeenCalledOnce();
	fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
	fireEvent.click(screen.getByRole("button", { name: "Close Lil Nurdin chat" }));
	expect(close).toHaveBeenCalledTimes(2);
});
