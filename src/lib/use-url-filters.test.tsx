import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { listHref, useUrlFilters, useUrlSearch } from "./use-url-filters";

vi.mock("next/navigation", () => import("@/test/navigation"));
afterEach(cleanup);

function Filters() {
	const { get, set } = useUrlFilters();
	const [text, search] = useUrlSearch();
	return (
		<>
			<input aria-label="Search" value={text} onChange={(e) => search(e.target.value)} />
			<output>{get("namespace")}</output>
			<button type="button" onClick={() => set({ examples: "true", namespace: "" })}>
				Include examples
			</button>
		</>
	);
}

const box = () => screen.getByLabelText<HTMLInputElement>("Search");

it("reads filters from the address and writes them back", () => {
	window.history.replaceState(null, "", "/jobs?q=load&namespace=ops");
	render(<Filters />);
	expect(box().value).toBe("load");
	expect(screen.getByRole("status").textContent).toBe("ops");
	fireEvent.change(box(), { target: { value: "daily" } });
	expect(window.location.search).toBe("?q=daily&namespace=ops");
});

it("applies several changes in one write and drops empty keys", () => {
	window.history.replaceState(null, "", "/jobs?q=load&namespace=ops");
	render(<Filters />);
	fireEvent.click(screen.getByRole("button", { name: "Include examples" }));
	expect(window.location.pathname + window.location.search).toBe("/jobs?q=load&examples=true");
});

it("resets the search box when the address changes from outside", () => {
	window.history.replaceState(null, "", "/jobs?q=load");
	render(<Filters />);
	act(() => window.history.replaceState(null, "", "/jobs"));
	expect(box().value).toBe("");
});

it("remembers the filters a list was left with, for its Back link", () => {
	expect(listHref("/contracts")).toBe("/contracts");
	window.history.replaceState(null, "", "/contracts?q=load");
	render(<Filters />);
	fireEvent.change(box(), { target: { value: "daily" } });
	expect(listHref("/contracts")).toBe("/contracts?q=daily");
	act(() => window.history.replaceState(null, "", "/contracts"));
	expect(listHref("/contracts")).toBe("/contracts");
});
