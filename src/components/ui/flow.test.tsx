import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Flow, FlowLine, useFlowBox } from "./flow";

afterEach(() => {
	cleanup();
	localStorage.clear();
});

function Box({ id }: { id: string }) {
	return (
		<button type="button" {...useFlowBox(id, 0)}>
			{id}
		</button>
	);
}

function show(count = 2) {
	const links = Array.from({ length: count }, (_, i) => ({
		id: `l${i}`,
		source: `n${i}`,
		target: `n${i + 1}`,
	}));
	// A branch off the path, which must step back when another path is pointed at.
	links.push({ id: "side", source: "n0", target: "other" });
	return render(
		<Flow links={links} steps={1}>
			{["n0", "n1", "n2", "other"].map((id) => (
				<Box key={id} id={id} />
			))}
			<svg aria-hidden="true">
				{links.map((link) => (
					<FlowLine key={link.id} id={link.id} path="M 0 0 L 9 9" step={0} />
				))}
			</svg>
		</Flow>,
	);
}
const state = (name: string) => screen.getByRole("button", { name }).getAttribute("data-flow");

it("shows only the path through the box pointed at, and everything again after", () => {
	const { container } = show();
	expect(state("n1")).toBeNull();
	fireEvent.mouseEnter(screen.getByRole("button", { name: "n1" }));
	expect(["n0", "n1", "n2", "other"].map(state)).toEqual(["on", "on", "on", "off"]);
	expect(
		[...container.querySelectorAll(".flow-line")].map((l) => l.getAttribute("data-flow")),
	).toEqual(["on", "on", "off"]);
	fireEvent.mouseLeave(screen.getByRole("button", { name: "n1" }));
	expect(state("other")).toBeNull();
});

it("pauses the motion and keeps that choice for the next diagram", () => {
	const { unmount } = show();
	expect(screen.getByRole("figure").hasAttribute("data-still")).toBe(false);
	fireEvent.click(screen.getByRole("button", { name: "Pause motion" }));
	expect(screen.getByRole("figure").hasAttribute("data-still")).toBe(true);
	unmount();
	show();
	expect(screen.getByRole("figure").hasAttribute("data-still")).toBe(true);
	expect(screen.queryByText(/not live runs/)).toBeNull();
	fireEvent.click(screen.getByRole("button", { name: "Play motion" }));
	expect(screen.getByRole("figure").hasAttribute("data-still")).toBe(false);
});

it("leaves the dots out of a very large diagram", () => {
	expect(show().container.querySelectorAll(".flow-dot")).toHaveLength(3);
	cleanup();
	expect(show(60).container.querySelectorAll(".flow-dot")).toHaveLength(0);
});
