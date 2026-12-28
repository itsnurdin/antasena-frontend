import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, expect, it } from "vitest";
import { useListPlace, usePagePlace } from "./list-place";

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

it("still reaches a place that the list cannot scroll to at first, and keeps it known", async () => {
	leave("/jobs?q=tall", 480);
	const back = () => {
		visit("/jobs?q=tall");
		act(() => void window.dispatchEvent(new PopStateEvent("popstate")));
		render(<List />);
	};
	back();
	// The panel is not limited in height yet, so the browser stops the list early.
	box().scrollTop = 160;
	fireEvent.scroll(box());
	await waitFor(() => expect(box().scrollTop).toBe(480));
	cleanup();
	back();
	expect(box().scrollTop).toBe(480);
	fireEvent.wheel(box());
	box().scrollTop = 90;
	await settle();
	expect(box().scrollTop).toBe(90);
});

/** The app around the pages: its box stays, only the page in it changes. */
function App({ path }: { path: string }) {
	const page = useRef<HTMLDivElement>(null);
	usePagePlace(page, path);
	return <div ref={page} data-testid="box" />;
}
function app(path: string) {
	visit(path);
	const { rerender } = render(<App path={path} />);
	const to = (next: string) => rerender(<App path={next.split("?")[0]} />);
	const back = (state: unknown = { page: true }) =>
		act(() => void window.dispatchEvent(new PopStateEvent("popstate", { state })));
	return {
		scroll: (top: number) => {
			box().scrollTop = top;
			fireEvent.scroll(box());
		},
		/** The router scrolls a new page to its top, unless the link says to stay. */
		open: (next: string, stay = false) => {
			visit(next);
			to(next);
			if (!stay) box().scrollTop = 0;
		},
		/** `early`: the router draws the page before our listener hears of the event. */
		back: (next: string, early = false) => {
			visit(next);
			if (early) to(next);
			back();
			if (!early) to(next);
		},
		jump: () => back(null),
	};
}
const settle = () => act(() => new Promise((done) => setTimeout(done, 20)));

it.each([false, true])(
	"returns a whole page to its place after Back (drawn first: %s)",
	async (early) => {
		const page = app("/runs-a");
		page.scroll(800);
		page.open("/overview-a");
		page.scroll(300);
		page.back("/runs-a", early);
		expect(box().scrollTop).toBe(800);
	},
);

it("stays where it is when a record is picked without scrolling", async () => {
	const page = app("/contracts/a");
	page.scroll(150);
	page.open("/contracts/b", true);
	await settle();
	expect(box().scrollTop).toBe(150);
});

it("does not return a page to the place of an earlier visit", async () => {
	const page = app("/runs-b");
	page.scroll(800);
	page.open("/overview-b");
	page.open("/runs-b");
	await settle();
	page.open("/overview-b");
	page.back("/runs-b");
	expect(box().scrollTop).toBe(0);
});

it("lets the reader scroll on, and leaves a jump to an anchor alone", async () => {
	const page = app("/runs-c");
	page.scroll(800);
	page.open("/overview-c");
	page.back("/runs-c");
	fireEvent.wheel(box());
	page.scroll(500);
	await settle();
	expect(box().scrollTop).toBe(500);
	box().scrollTop = 90;
	page.jump();
	expect(box().scrollTop).toBe(90);
});
