import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import NotFound from "./not-found";

// The shell and the session have their own tests.
vi.mock("@/components/layout/app-shell", () => ({
	AppShell: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));
vi.mock("@/components/operations/session-boundary", () => ({
	SessionBoundary: ({ children }: { children: ReactNode }) => children,
}));

afterEach(cleanup);

it("says the page was not found and offers a way back", () => {
	render(<NotFound />);
	expect(screen.getByRole("heading", { name: "Page not found" })).toBeTruthy();
	expect(screen.getByRole("link", { name: "Go to Home" }).getAttribute("href")).toBe("/home");
	expect(screen.getByRole("link", { name: "Browse the data catalog" }).getAttribute("href")).toBe(
		"/catalog",
	);
});
