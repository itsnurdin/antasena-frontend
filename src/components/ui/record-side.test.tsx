import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { specsApi } from "@/lib/api";
import type { DefinitionSummary } from "@/lib/spec-types";
import { DefinitionsBeside } from "./record-side";

vi.mock("next/navigation", () => ({ usePathname: () => "/tables/demo.example" }));
vi.mock("@/lib/api", async (original) => ({
	...(await original<typeof import("@/lib/api")>()),
	specsApi: { definitions: vi.fn() },
}));

const row = (id: string, example = false) =>
	({ id, kind: "table", namespace: "operations", example }) as DefinitionSummary;

function view() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<QueryClientProvider client={client}>
			<DefinitionsBeside>
				<p>The record</p>
			</DefinitionsBeside>
		</QueryClientProvider>,
	);
}

afterEach(() => {
	cleanup();
	localStorage.clear();
});

it("lists the neighbours, marks the open record and leaves other examples out", async () => {
	vi.mocked(specsApi.definitions).mockResolvedValue([
		row("silver.first"),
		row("gold.second"),
		row("demo.example", true),
		row("demo.other", true),
	]);
	view();
	const list = within(await screen.findByRole("navigation", { name: "Table definitions" }));
	expect(list.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
		"/tables/silver.first",
		"/tables/gold.second",
		"/tables/demo.example",
	]);
	expect(list.getByRole("link", { current: "page" }).getAttribute("href")).toBe(
		"/tables/demo.example",
	);
	fireEvent.change(list.getByRole("searchbox"), { target: { value: "gold" } });
	expect(list.getAllByRole("link")).toHaveLength(1);
	expect(list.getByText("1 of 3")).toBeTruthy();
});

it("keeps the record and shows no list when the list cannot be read", async () => {
	vi.mocked(specsApi.definitions).mockRejectedValue(new Error("down"));
	view();
	await vi.waitFor(() => expect(specsApi.definitions).toHaveBeenCalled());
	expect(screen.getByText("The record")).toBeTruthy();
	expect(screen.queryByRole("navigation")).toBeNull();
});
