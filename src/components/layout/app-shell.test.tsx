import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render as renderPlain, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AppShell } from "./app-shell";
import { currentHref, NAV_GROUPS } from "./nav-config";

const mocks = vi.hoisted(() => ({ pathname: "/home" }));
vi.mock("next/navigation", () => ({
	usePathname: () => mocks.pathname,
	useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("next-themes", () => ({ useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn() }) }));
vi.mock("@/components/companion/lil-nurdin", () => ({ LilNurdinCompanion: () => null }));

const items = NAV_GROUPS.flatMap((group) => group.items);
const scrollIntoView = vi.fn();

function render(ui: ReactNode) {
	const client = new QueryClient();
	return renderPlain(ui, {
		wrapper: ({ children }) => (
			<QueryClientProvider client={client}>{children}</QueryClientProvider>
		),
	});
}

beforeEach(() => {
	mocks.pathname = "/home";
	HTMLElement.prototype.scrollIntoView = scrollIntoView;
});
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

function currentLinks(label: string) {
	return within(screen.getByLabelText(label))
		.queryAllByRole("link")
		.filter((link) => link.getAttribute("aria-current") === "page")
		.map((link) => link.textContent);
}

it("names one current page by the longest whole-segment match", () => {
	expect(currentHref("/jobs/new", items)).toBe("/jobs/new");
	expect(currentHref("/jobs/daily_load", items)).toBe("/jobs");
	expect(currentHref("/jobs", items)).toBe("/jobs");
	expect(currentHref("/access/roles", items)).toBe("/access/roles");
	expect(currentHref("/tables/facility_silver.pue", items)).toBe("/tables");
	expect(currentHref("/catalogue", items)).toBeUndefined();
	expect(currentHref("/streams/new", items)).toBeUndefined();
	expect(currentHref("/", items)).toBeUndefined();
});

it("marks only Request a job as current on /jobs/new in both navigations", () => {
	mocks.pathname = "/jobs/new";
	render(<AppShell>content</AppShell>);
	expect(currentLinks("Main navigation")).toEqual(["Request a job"]);
	expect(currentLinks("Mobile navigation")).toEqual(["Request a job"]);
});

it("marks nothing current on a page outside the navigation", () => {
	mocks.pathname = "/catalogue";
	render(<AppShell>content</AppShell>);
	expect(currentLinks("Main navigation")).toEqual([]);
	expect(currentLinks("Mobile navigation")).toEqual([]);
	expect(scrollIntoView).not.toHaveBeenCalled();
});

it("offers a skip link to the main content before the navigation", () => {
	render(<AppShell>content</AppShell>);
	const skip = screen.getByRole("link", { name: "Skip to main content" });
	const links = screen.getAllByRole("link");
	expect(links[0]).toBe(skip);
	expect(skip.getAttribute("href")).toBe("#main-content");
	const main = screen.getByRole("main");
	expect(main.id).toBe("main-content");
	expect(main.tabIndex).toBe(-1);
	expect(main.textContent).toBe("content");
});

it("styles the current mobile link and scrolls it into view on each route", () => {
	mocks.pathname = "/access/audit";
	const { rerender } = render(<AppShell>content</AppShell>);
	const mobile = within(screen.getByLabelText("Mobile navigation"));
	const audit = mobile.getByRole("link", { name: "Audit log" });
	expect(audit.className).toContain("font-bold");
	expect(mobile.getByRole("link", { name: "Jobs" }).className).not.toContain("font-bold");
	expect(scrollIntoView).toHaveBeenCalledTimes(1);
	expect(scrollIntoView.mock.contexts[0]).toBe(audit);
	expect(scrollIntoView).toHaveBeenLastCalledWith({ block: "nearest", inline: "center" });
	mocks.pathname = "/catalog";
	rerender(<AppShell>content</AppShell>);
	expect(scrollIntoView).toHaveBeenCalledTimes(2);
	expect(scrollIntoView.mock.contexts[1]).toBe(
		mobile.getByRole("link", { name: "Data catalog" }),
	);
});

it("opens the narrow-screen menu on request and closes it on Escape and on a new route", () => {
	const { rerender } = render(<AppShell>content</AppShell>);
	const menu = screen.getByLabelText("Mobile navigation");
	const open = screen.getByRole("button", { name: "Open menu" });
	expect(menu.className).toContain("hidden max-h");
	fireEvent.click(open);
	expect(open.getAttribute("aria-expanded")).toBe("true");
	expect(menu.className).toContain("flex max-h");
	fireEvent.keyDown(window, { key: "Escape" });
	expect(open.getAttribute("aria-expanded")).toBe("false");
	expect(document.activeElement).toBe(open);
	fireEvent.click(open);
	mocks.pathname = "/jobs";
	rerender(<AppShell>content</AppShell>);
	expect(open.getAttribute("aria-expanded")).toBe("false");
});

it("shows the pages of the current area beside the areas, and only one menu wide", () => {
	mocks.pathname = "/jobs";
	render(<AppShell>content</AppShell>);
	const aside = screen.getByLabelText("Main navigation");
	const areas = within(within(aside).getByRole("navigation", { name: "Areas" }));
	const pages = within(within(aside).getByRole("navigation", { name: "Pages in Batch" }));
	expect(areas.getByRole("link", { name: "Governance" }).getAttribute("href")).toBe("/contracts");
	expect(areas.getByRole("link", { name: "Batch" }).getAttribute("aria-current")).toBeNull();
	expect(pages.getByRole("link", { current: "page" }).textContent).toBe("Jobs");
	expect(aside.dataset.collapsed).toBe("false");
	fireEvent.click(screen.getByRole("button", { name: "Show page names" }));
	expect(aside.dataset.collapsed).toBe("true");
	fireEvent.click(screen.getByRole("button", { name: "Expand sidebar" }));
	expect(aside.dataset.collapsed).toBe("false");
	expect(screen.getByRole("button", { name: "Show page names" })).toBeTruthy();
});

it("shows no page menu for an area of one page", () => {
	mocks.pathname = "/overview";
	render(<AppShell>content</AppShell>);
	expect(screen.queryByRole("navigation", { name: /^Pages in/ })).toBeNull();
});
