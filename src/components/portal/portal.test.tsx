import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ListHandle } from "./list-width";
import { MenuFooter } from "./menu-footer";
import { Toaster, toast } from "./toast";

vi.mock("next/navigation", () => ({
	usePathname: () => "/jobs",
	useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("next-themes", () => ({ useTheme: () => ({ resolvedTheme: "light", setTheme: vi.fn() }) }));

beforeEach(() => localStorage.clear());
afterEach(cleanup);

it("puts a message in a live region that was already on the page", () => {
	render(<Toaster />);
	const region = screen.getByRole("status");
	expect(region.textContent).toBe("");
	act(() => toast("Copied"));
	expect(screen.getByRole("status")).toBe(region);
	expect(region.textContent).toBe("Copied");
});

it("tells the measured width of the list, and moves to both ends", () => {
	render(
		<div>
			<div />
			<ListHandle />
		</div>,
	);
	const handle = screen.getByRole("separator", { name: "List width" });
	Object.defineProperty(handle.previousElementSibling, "offsetWidth", { value: 325 });
	act(() => handle.focus());
	expect(handle.getAttribute("aria-valuenow")).toBe("325");
	fireEvent.keyDown(handle, { key: "ArrowRight" });
	expect(handle.getAttribute("aria-valuenow")).toBe("341");
	fireEvent.keyDown(handle, { key: "Home" });
	expect(handle.getAttribute("aria-valuenow")).toBe("260");
	fireEvent.keyDown(handle, { key: "End" });
	expect(handle.getAttribute("aria-valuenow")).toBe("620");
});

it("goes back to its button when the keyboard leaves a pop-out at either end", () => {
	const client = new QueryClient();
	client.setQueryData(["session"], {
		person_id: "ani",
		display_name: "Ani",
		namespaces: ["operations"],
		auth_mode: "oidc",
	});
	render(
		<QueryClientProvider client={client}>
			<div className="l1">
				<MenuFooter narrow={false} />
			</div>
		</QueryClientProvider>,
	);
	const account = screen.getByRole("button", { name: /^Account Ani/ });
	for (const [at, shiftKey] of [
		["Sign out", false],
		["Settings", true],
	] as const) {
		fireEvent.click(account);
		screen.getByRole("button", { name: at }).focus();
		fireEvent.keyDown(document.activeElement as Element, { key: "Tab", shiftKey });
		expect(screen.queryByRole("group", { name: "Account" })).toBeNull();
		expect(document.activeElement).toBe(account);
	}
});
