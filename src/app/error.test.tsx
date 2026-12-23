import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AppError from "./(app)/error";
import RootError from "./error";

beforeEach(() => {
	vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

it.each([
	["inside the app", AppError],
	["outside the shell", RootError],
])("offers a retry and a way out for a page that breaks %s", (_, Boundary) => {
	const retry = vi.fn();
	render(<Boundary error={new Error("secret detail")} retry={retry} />);
	expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("This page stopped working");
	// The raw message is for the console, not for the reader.
	expect(screen.queryByText(/secret detail/)).toBeNull();
	expect(console.error).toHaveBeenCalled();
	fireEvent.click(screen.getByRole("button", { name: "Try again" }));
	expect(retry).toHaveBeenCalledOnce();
	expect(screen.getByRole("link", { name: "Go to Home" }).getAttribute("href")).toBe("/home");
});

it("gives the reference of a server error, to quote to an operator", () => {
	render(<AppError error={Object.assign(new Error("x"), { digest: "4711" })} retry={vi.fn()} />);
	expect(screen.getByText("Error reference: 4711")).toBeTruthy();
});
