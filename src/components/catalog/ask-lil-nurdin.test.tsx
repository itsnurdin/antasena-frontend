import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import * as ask from "@/components/companion/ask-request";
import { AskLilNurdin } from "./ask-lil-nurdin";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

it("asks the companion to open with this table and says nothing when it was handled", () => {
	const spy = vi.spyOn(ask, "requestAsk").mockReturnValue(true);
	render(<AskLilNurdin id="facility_silver.x" />);
	fireEvent.click(screen.getByRole("button", { name: "Ask Lil Nurdin about this table" }));
	expect(spy).toHaveBeenCalledWith("facility_silver.x");
	expect(screen.queryByRole("status")).toBeNull();
});

it("says plainly that chat is unavailable when the companion could not open", () => {
	vi.spyOn(ask, "requestAsk").mockReturnValue(false);
	render(<AskLilNurdin id="facility_silver.x" />);
	fireEvent.click(screen.getByRole("button", { name: "Ask Lil Nurdin about this table" }));
	expect(screen.getByRole("status").textContent).toMatch(/not available right now/);
});
