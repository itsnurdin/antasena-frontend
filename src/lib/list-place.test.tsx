import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, expect, it } from "vitest";
import { returnTo, useListPlace } from "./list-place";

function List() {
	const box = useRef<HTMLDivElement>(null);
	useListPlace(box, "Jobs");
	return (
		<div ref={box} data-testid="box">
			<a href="/jobs/one">row</a>
		</div>
	);
}
const box = () => screen.getByTestId("box");
const visit = (href: string) => window.history.replaceState(null, "", href);
/** Scrolls the list at `href`, opens a row, and leaves. */
function leave(href: string, top: number) {
	visit(href);
	render(<List />);
	box().scrollTop = top;
	fireEvent.click(screen.getByRole("link"));
	cleanup();
	visit("/jobs/one");
}
afterEach(cleanup);

it("returns to the same place after Back", () => {
	leave("/jobs?q=a", 640);
	visit("/jobs?q=a");
	act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
	render(<List />);
	expect(box().scrollTop).toBe(640);
});

it("returns to the same place when the router draws the list before the Back event", () => {
	leave("/jobs?q=early", 420);
	visit("/jobs?q=early");
	render(<List />);
	expect(box().scrollTop).toBe(0);
	act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
	expect(box().scrollTop).toBe(420);
});

it("does not carry an unused return over to a later visit", () => {
	leave("/jobs?q=later", 420);
	visit("/jobs?q=later");
	// Back to a list that never appeared, then on by a click.
	act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
	const menu = document.createElement("a");
	menu.href = "/glossary";
	document.body.append(menu);
	fireEvent.click(menu);
	menu.remove();
	render(<List />);
	expect(box().scrollTop).toBe(0);
});

it("returns to the same place through a Back link, but only for the same filters", () => {
	leave("/jobs?q=b", 300);
	visit("/jobs?q=b");
	returnTo("/jobs?q=b");
	render(<List />);
	expect(box().scrollTop).toBe(300);
	cleanup();
	visit("/jobs?q=other");
	returnTo("/jobs?q=other");
	render(<List />);
	expect(box().scrollTop).toBe(0);
});

it("starts at the top when the list is opened anew", () => {
	leave("/jobs?q=c", 500);
	visit("/jobs?q=c");
	render(<List />);
	expect(box().scrollTop).toBe(0);
});

it("still returns after a key press or a click on nothing while the list loads", () => {
	leave("/jobs?q=slow", 700);
	visit("/jobs?q=slow");
	act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
	fireEvent.keyDown(document.body, { key: "Shift" });
	fireEvent.click(document.body);
	render(<List />);
	expect(box().scrollTop).toBe(700);
});

it("returns to the latest visit, not an earlier one", () => {
	leave("/jobs?q=twice", 260);
	visit("/jobs?q=twice");
	render(<List />);
	fireEvent.click(document.body);
	cleanup();
	act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
	render(<List />);
	expect(box().scrollTop).toBe(0);
});

it("gives the focus back to the row that was opened", async () => {
	leave("/jobs?q=focus", 100);
	visit("/jobs?q=focus");
	act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
	render(<List />);
	await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("link")));
});
