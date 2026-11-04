import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import Home from "@/app/page";
import { AuthErrorView } from "./auth-error-view";

afterEach(() => {
	cleanup();
	vi.unstubAllGlobals();
});

it("shows the message for the code, a way to try again, and removes the code from the URL", () => {
	const replaceState = vi.fn();
	vi.stubGlobal("history", { replaceState });
	render(<AuthErrorView code="not_permitted" />);
	expect(screen.getByRole("alert").textContent).toMatch(/not permitted|not allowed/i);
	const link = screen.getByRole("link", { name: /Try signing in again/ });
	expect(link.getAttribute("href")).toBe("/api/auth/google/login?next=%2Fcatalog");
	expect(replaceState).toHaveBeenCalledTimes(1);
	expect(String(replaceState.mock.calls[0][2])).not.toContain("auth_error");
});

it("shows the Retry-After hint when rate limited", () => {
	vi.stubGlobal("history", { replaceState: vi.fn() });
	render(<AuthErrorView code="rate_limited" />);
	expect(screen.getByText(/minute/i)).toBeTruthy();
});

it("shows a generic message for an unknown code without echoing it", () => {
	vi.stubGlobal("history", { replaceState: vi.fn() });
	render(<AuthErrorView code="made-up-code" />);
	expect(screen.getByRole("alert")).toBeTruthy();
	expect(screen.queryByText(/made-up-code/)).toBeNull();
});

it("the home page shows the error view for ?auth_error=, and still redirects to the catalog otherwise", async () => {
	const withCode = await Home({ searchParams: Promise.resolve({ auth_error: "state" }) });
	expect(withCode).toBeTruthy();
	await expect(Home({ searchParams: Promise.resolve({}) })).rejects.toMatchObject({
		digest: expect.stringContaining("NEXT_REDIRECT"),
	});
});
