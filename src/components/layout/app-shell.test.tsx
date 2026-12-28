import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	act,
	cleanup,
	fireEvent,
	render as renderPlain,
	screen,
	within,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { admit, readHomeChat, setDraft } from "@/lib/home-chat";
import { AppShell } from "./app-shell";
import { currentHref, NAV_GROUPS } from "./nav-config";

const mocks = vi.hoisted(() => ({ pathname: "/home" }));
vi.mock("next/navigation", () => ({
	usePathname: () => mocks.pathname,
	useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("next-themes", () => ({ useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn() }) }));
vi.mock("@/components/portal/home-history", () => ({ HomeHistory: () => null }));
vi.mock("@/components/companion/lil-nurdin", () => ({ LilNurdinCompanion: () => null }));

const items = NAV_GROUPS.flatMap((group) => group.items);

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
	localStorage.clear();
	windowWidth(1600);
});
afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const menu = () => screen.getByRole("navigation", { name: "Main navigation" });
const app = () => document.getElementById("app") as HTMLElement;
const button = (name: string) => screen.getByRole("button", { name });

/** happy-dom has no layout, so the width queries are answered here. */
function windowWidth(width: number) {
	window.matchMedia = ((query: string) => ({
		matches: width <= Number(/max-width: (\d+)px/.exec(query)?.[1] ?? 0),
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
	})) as unknown as typeof window.matchMedia;
	Object.defineProperty(window, "innerWidth", { value: width, configurable: true });
}

it("names one current page by the longest whole-segment match", () => {
	expect(currentHref("/jobs/new", items)).toBe("/jobs/new");
	expect(currentHref("/jobs/daily_load", items)).toBe("/jobs");
	expect(currentHref("/access/roles", items)).toBe("/access/roles");
	expect(currentHref("/tables/facility_silver.pue", items)).toBe("/tables");
	expect(currentHref("/contracts/new", items)).toBe("/contracts/new");
	expect(currentHref("/catalogue", items)).toBeUndefined();
	expect(currentHref("/", items)).toBeUndefined();
});

it("marks the area in the main menu and only its page beside it", () => {
	mocks.pathname = "/jobs/new";
	render(<AppShell>content</AppShell>);
	const batch = within(menu()).getByRole("link", { name: "Batch" });
	expect(batch.getAttribute("aria-current")).toBe("true");
	const pages = screen.getByRole("navigation", { name: "Pages in Batch" });
	const current = within(pages).getByRole("link", { current: "page" });
	expect(current.textContent).toContain("Create job");
	expect(within(pages).getByText("Quick actions")).toBeTruthy();
	expect(within(pages).queryByText("Propose metadata change")).toBeNull();
});

it("marks nothing current and shows no second panel outside the menu", () => {
	mocks.pathname = "/catalogue";
	render(<AppShell>content</AppShell>);
	expect(document.querySelector("[aria-current]")).toBeNull();
	expect(document.getElementById("l2")).toBeNull();
});

it("offers a skip link to the main content before the navigation", () => {
	render(<AppShell>content</AppShell>);
	const skip = screen.getByRole("link", { name: "Skip to main content" });
	expect(screen.getAllByRole("link")[0]).toBe(skip);
	expect(skip.getAttribute("href")).toBe("#main-content");
	const main = screen.getByRole("main");
	expect(main.id).toBe("main-content");
	expect(main.tabIndex).toBe(-1);
	expect(main.textContent).toBe("content");
});

it("keeps only one menu level wide and remembers the choice", () => {
	mocks.pathname = "/jobs";
	const { unmount } = render(<AppShell>content</AppShell>);
	expect(app().className).toContain("x2");
	fireEvent.click(button("Expand the main menu"));
	expect(app().className).toContain("x1");
	expect(app().className).not.toContain("x2");
	unmount();
	render(<AppShell>content</AppShell>);
	expect(app().className).toContain("x1");
	fireEvent.click(button("Collapse the main menu"));
	expect(app().className).not.toMatch(/x1|x2/);
	fireEvent.click(button("Expand the area panel"));
	expect(app().className).toContain("x2");
});

it("slides the conversations of Home out while its entry is pointed at", () => {
	vi.useFakeTimers();
	localStorage.setItem("antasena:nav", "main");
	render(<AppShell>content</AppShell>);
	const over = (node: Element) =>
		act(() => {
			fireEvent.pointerOver(node, { pointerType: "mouse", clientX: 400 });
			vi.advanceTimersByTime(400);
		});
	const home = within(menu()).getByRole("link", { name: "Home" });
	expect(home.getAttribute("aria-expanded")).toBe("false");
	over(home);
	expect(app().className).toContain("peek");
	expect(home.getAttribute("aria-expanded")).toBe("true");
	over(screen.getByRole("main"));
	expect(app().className).not.toContain("peek");
	over(home);
	act(() => void fireEvent.keyDown(document.body, { key: "Escape" }));
	expect(app().className).not.toContain("peek");
	expect(document.activeElement).toBe(home);
	vi.useRealTimers();
});

it("names a folded menu entry beside it", () => {
	mocks.pathname = "/jobs";
	localStorage.setItem("antasena:nav", "min");
	render(<AppShell>content</AppShell>);
	const stream = within(menu()).getByRole("link", { name: "Stream" });
	(stream.querySelector(".t") as HTMLElement).style.display = "none";
	fireEvent.pointerOver(stream);
	expect(document.querySelector(".tip")?.textContent).toBe("Stream");
});

it("gives every folded menu entry a name", () => {
	mocks.pathname = "/jobs";
	localStorage.setItem("antasena:nav", "min");
	render(<AppShell>content</AppShell>);
	const pages = screen.getByRole("navigation", { name: "Pages in Batch" });
	for (const link of [
		...within(menu()).getAllByRole("link"),
		...within(pages).getAllByRole("link"),
	])
		expect(link.getAttribute("aria-label")).toBeTruthy();
});

it("moves into the narrow-screen menu, shuts off the page behind it and comes back", () => {
	windowWidth(800);
	render(<AppShell>content</AppShell>);
	const behind = screen.getByRole("main").closest(".main") as HTMLElement;
	fireEvent.click(button("Open menu"));
	expect(document.activeElement).toBe(button("Close menu"));
	expect(behind.hasAttribute("inert")).toBe(true);
	fireEvent.click(button("Close menu"));
	expect(document.activeElement).toBe(button("Open menu"));
	expect(behind.hasAttribute("inert")).toBe(false);
});

it("opens the narrow-screen menu on request and closes it on Escape and on a new route", () => {
	windowWidth(800);
	const { rerender } = render(<AppShell>content</AppShell>);
	const open = button("Open menu");
	fireEvent.click(open);
	expect(app().className).toContain("open");
	expect(open.getAttribute("aria-expanded")).toBe("true");
	fireEvent.keyDown(window, { key: "Escape" });
	expect(app().className).not.toContain("open");
	expect(open.getAttribute("aria-expanded")).toBe("false");
	expect(document.activeElement).toBe(open);
	fireEvent.click(open);
	fireEvent.click(within(menu()).getByRole("button", { name: "Batch" }));
	expect(within(menu()).getByRole("link", { name: /^Runs/ })).toBeTruthy();
	mocks.pathname = "/jobs";
	rerender(<AppShell>content</AppShell>);
	expect(app().className).not.toContain("open");
});

it("says on every page whether its data is live or an example", () => {
	mocks.pathname = "/streams";
	const { rerender } = render(<AppShell>content</AppShell>);
	expect(screen.getByRole("note").textContent).toContain("made-up example data");
	mocks.pathname = "/ontology";
	rerender(<AppShell>content</AppShell>);
	expect(screen.getByRole("note").textContent).toContain("Live page");
});

it("empties the conversations on any page when another person signs in", () => {
	mocks.pathname = "/catalog";
	admit("ani");
	setDraft("half a thought");
	const client = new QueryClient();
	client.setQueryData(["session"], { person_id: "ani", auth_mode: "oidc" });
	renderPlain(
		<QueryClientProvider client={client}>
			<AppShell>page</AppShell>
		</QueryClientProvider>,
	);
	expect(readHomeChat().draft).toBe("half a thought");
	act(() => {
		client.setQueryData(["session"], { person_id: "budi", auth_mode: "oidc" });
	});
	expect(readHomeChat()).toMatchObject({ owner: "budi", draft: "" });
});
