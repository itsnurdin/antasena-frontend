import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { PauseToggle } from "./pause-toggle";

afterEach(cleanup);

it("toggles pause when motion is not reduced", () => {
	const toggle = vi.fn();
	render(<PauseToggle paused={false} motionReduced={false} togglePause={toggle} />);
	fireEvent.click(screen.getByRole("button", { name: "Pause all Lil Nurdin animations" }));
	expect(toggle).toHaveBeenCalledOnce();
});

it("shows Play when paused", () => {
	render(<PauseToggle paused motionReduced={false} togglePause={() => {}} />);
	const button = screen.getByRole("button", { name: "Resume all Lil Nurdin animations" });
	expect(button.textContent).toBe("Play");
});

it("replaces the toggle with a note when motion is reduced", () => {
	render(<PauseToggle paused motionReduced togglePause={() => {}} />);
	expect(screen.queryByRole("button")).toBeNull();
	expect(screen.getByText("Motion reduced").tagName).toBe("SPAN");
});
