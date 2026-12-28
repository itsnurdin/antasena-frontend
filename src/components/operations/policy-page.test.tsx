import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { operationsApi, type Session } from "@/lib/operations-api";
import { PolicyPage } from "./roles";
import { session, view } from "./test-fixtures";

vi.mock("next/navigation", () => import("@/test/navigation"));
vi.mock("@/lib/operations-api", async (original) => ({
	...(await original<typeof import("@/lib/operations-api")>()),
	operationsApi: {
		session: vi.fn(),
	},
}));

afterEach(() => {
	cleanup();
	vi.resetAllMocks();
});

it("distinguishes application policy from real system grants", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue(session);
	view(<PolicyPage />);
	expect(await screen.findByText(/not actual database/)).toBeTruthy();
	expect(await screen.findByText(/job:submit/)).toBeTruthy();
	expect(screen.getByText(/fixture/)).toBeTruthy();
});

it("does not crash on a session with absent fields", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue({} as Session);
	view(<PolicyPage />);
	expect(await screen.findByText(/not actual database/)).toBeTruthy();
});

it("shows the example registry as a sample, apart from what this session may do", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue(session);
	view(<PolicyPage />);
	const registry = screen.getByRole("table", { name: "Example role registry" });
	expect(registry.closest(".panel")?.textContent).toContain("Sample");
	const mine = await screen.findByRole("table", { name: "Your permissions" });
	expect(mine.closest(".panel")?.textContent).not.toContain("Sample");
	expect(registry.closest(".panel")?.contains(mine)).toBe(false);
	expect(registry.textContent).not.toContain(session.person_id);
	for (const link of screen.getAllByRole("link", { name: "Request a change" }))
		expect(link.getAttribute("href")).toBe("/access/request");
});

it("names example secrets without a value or a field for one", async () => {
	vi.mocked(operationsApi.session).mockResolvedValue(session);
	view(<PolicyPage />);
	fireEvent.click(screen.getByRole("tab", { name: "Secrets & resources" }));
	expect(window.location.search).toBe("?tab=secrets");
	expect(screen.getByRole("tabpanel").textContent).toContain("Secret values are never shown");
	expect(screen.queryByRole("textbox")).toBeNull();
	fireEvent.click(screen.getByRole("tab", { name: "Role registry" }));
	expect(window.location.search).toBe("");
});
