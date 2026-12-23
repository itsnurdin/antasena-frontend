import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Flow, FlowLine, useFlowBox } from "./flow";

afterEach(() => {
	cleanup();
	vi.useRealTimers();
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
	vi.useFakeTimers();
	const { container } = show();
	expect(state("n1")).toBeNull();
	fireEvent.mouseEnter(screen.getByRole("button", { name: "n1" }));
	expect(["n0", "n1", "n2", "other"].map(state)).toEqual(["on", "on", "on", "off"]);
	expect(
		[...container.querySelectorAll(".flow-line")].map((l) => l.getAttribute("data-flow")),
	).toEqual(["on", "on", "off"]);
	fireEvent.mouseLeave(screen.getByRole("button", { name: "n1" }));
	act(() => void vi.advanceTimersByTime(1000));
	expect(state("other")).toBeNull();
});

it("goes straight from one path to the next across the gap between two boxes", () => {
	vi.useFakeTimers();
	show();
	fireEvent.mouseEnter(screen.getByRole("button", { name: "n1" }));
	fireEvent.mouseLeave(screen.getByRole("button", { name: "n1" }));
	act(() => void vi.advanceTimersByTime(100));
	expect(state("other")).toBe("off");
	fireEvent.mouseEnter(screen.getByRole("button", { name: "other" }));
	act(() => void vi.advanceTimersByTime(1000));
	expect([state("other"), state("n2")]).toEqual(["on", "off"]);
});

it("keeps the keyboard's path after the mouse has passed, without fading other boxes", () => {
	vi.useFakeTimers();
	const { container } = show();
	const lines = () =>
		[...container.querySelectorAll(".flow-line")].map((l) => l.getAttribute("data-flow"));
	const n2 = screen.getByRole("button", { name: "n2" });
	vi.spyOn(n2, "matches").mockReturnValue(true);
	fireEvent.focus(n2);
	expect(lines()).toEqual(["on", "on", "off"]);
	expect(state("other")).toBeNull();
	fireEvent.mouseEnter(screen.getByRole("button", { name: "other" }));
	expect(lines()).toEqual(["off", "off", "on"]);
	fireEvent.mouseLeave(screen.getByRole("button", { name: "other" }));
	act(() => void vi.advanceTimersByTime(1000));
	expect(lines()).toEqual(["on", "on", "off"]);
	fireEvent.blur(n2);
	expect(lines()).toEqual([null, null, null]);
});

it("does not stay faded when the box pointed at has left the diagram", () => {
	const diagram = (ids: [string, string]) => (
		<Flow links={[{ id: "l", source: ids[0], target: ids[1] }]} steps={1}>
			{ids.map((id) => (
				<Box key={id} id={id} />
			))}
		</Flow>
	);
	const { rerender } = render(diagram(["a", "b"]));
	fireEvent.mouseEnter(screen.getByRole("button", { name: "a" }));
	expect(state("b")).toBe("on");
	rerender(diagram(["p", "q"]));
	expect([state("p"), state("q")]).toEqual([null, null]);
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
	// The boxes are already there, so only the light comes back.
	expect(screen.getByRole("figure").hasAttribute("data-resumed")).toBe(true);
});

it("leaves the dots out of a very large diagram", () => {
	expect(show().container.querySelectorAll(".flow-dot")).toHaveLength(3);
	cleanup();
	expect(show(60).container.querySelectorAll(".flow-dot")).toHaveLength(0);
});
