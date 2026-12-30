import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CursorSetting } from "./cursor-setting";
import { CLIP } from "./octo-brain";
import { OctoCursor } from "./octo-cursor";
import { octoCursor, octoMint, setOctoFailed } from "./octo-preference";

const scene = vi.hoisted(() => ({ create: vi.fn(), draw: vi.fn(), dispose: vi.fn() }));
vi.mock("./octo-scene", () => ({ createOctoScene: scene.create }));

const root = document.documentElement;
let reduced = false;
const standingIn = () => root.classList.contains("octo-cursor-on");
const host = () => document.querySelector<HTMLElement>(".octo-cursor");

function move(target: Element, x: number, y: number, pointerType = "mouse", buttons = 0) {
	fireEvent(
		target,
		new PointerEvent("pointermove", {
			bubbles: true,
			clientX: x,
			clientY: y,
			pointerType,
			buttons,
		}),
	);
}

beforeEach(() => {
	reduced = false;
	scene.create.mockReset().mockResolvedValue({ draw: scene.draw, dispose: scene.dispose });
	scene.draw.mockReset().mockReturnValue({ attached: false, settling: false });
	scene.dispose.mockReset();
	vi.spyOn(window, "matchMedia").mockImplementation(
		() =>
			({
				matches: reduced,
				addEventListener: () => {},
				removeEventListener: () => {},
			}) as unknown as MediaQueryList,
	);
	// Happy DOM has no popovers.
	HTMLElement.prototype.showPopover = vi.fn();
	HTMLElement.prototype.hidePopover = vi.fn();
});

afterEach(() => {
	cleanup();
	act(() => {
		octoCursor.set(false);
		octoMint.set(false);
		setOctoFailed(false);
	});
	localStorage.clear();
	vi.restoreAllMocks();
});

function Waiting() {
	useQuery({ queryKey: ["never"], queryFn: () => new Promise<never>(() => {}) });
	return null;
}

function open(waiting = false) {
	return render(
		<QueryClientProvider client={new QueryClient()}>
			{/* octo-cursor.css is not applied here, and he asks which pointer an element has. */}
			<style>{"html, button, p { cursor: none; }"}</style>
			<CursorSetting />
			<button type="button">Save</button>
			<p>Text</p>
			{waiting ? <Waiting /> : null}
			<OctoCursor />
		</QueryClientProvider>,
	);
}
const box = () => screen.getByRole("button", { name: /delta as the mouse pointer/i });
const drawing = () => scene.draw.mock.lastCall?.[0];
const button = (type: string, target: Element, at = 0) =>
	fireEvent(
		target,
		new PointerEvent(type, {
			bubbles: true,
			clientX: 300,
			clientY: 300,
			button: at,
			pointerType: "mouse",
		}),
	);

describe("Delta pointer", () => {
	it("is off by default and loads nothing", async () => {
		open();
		expect(box().getAttribute("aria-pressed")).toBe("false");
		move(document.body, 5, 5);
		await act(async () => {});
		expect(host()).toBeNull();
		expect(scene.create).not.toHaveBeenCalled();
		expect(standingIn()).toBe(false);
	});

	it("follows the mouse once turned on, and gives the native pointer back when turned off", async () => {
		open();
		fireEvent.click(box());
		expect(localStorage.getItem("antasena:octo-cursor")).toBe("true");
		await waitFor(() => expect(scene.draw).toHaveBeenCalled());
		// Drawn, but the mouse has not been seen yet.
		expect(standingIn()).toBe(false);

		move(screen.getByRole("button", { name: "Save" }), 40, 60);
		expect(standingIn()).toBe(true);
		expect(host()?.querySelector<HTMLElement>(".octo-point")?.style.transform).toBe(
			"translate(40px, 60px)",
		);
		expect(host()?.getAttribute("aria-hidden")).toBe("true");

		fireEvent.click(box());
		expect(standingIn()).toBe(false);
		expect(host()).toBeNull();
		expect(scene.dispose).toHaveBeenCalledTimes(1);
	});

	it("reaches for what can be clicked, and lets go of it on plain text", async () => {
		octoCursor.set(true);
		open();
		await waitFor(() => expect(scene.draw).toHaveBeenCalled());
		scene.draw.mockReturnValue({ attached: true, settling: false });
		move(screen.getByRole("button", { name: "Save" }), 300, 300);
		await waitFor(() => expect(drawing().reach).not.toBeNull());
		// He stands beside it: the arm covers the distance.
		expect(Math.hypot(drawing().reach.x, drawing().reach.y)).toBeGreaterThan(50);
		expect(host()?.hasAttribute("data-attached")).toBe(true);
		scene.draw.mockReturnValue({ attached: false, settling: false });
		move(screen.getByText("Text"), 310, 300);
		await waitFor(() => expect(drawing().reach).toBeNull());
		expect(host()?.hasAttribute("data-attached")).toBe(false);
	});

	it("marks a click and pulls along what is dragged", async () => {
		octoCursor.set(true);
		open();
		await waitFor(() => expect(scene.draw).toHaveBeenCalled());
		const text = screen.getByText("Text");
		move(text, 300, 300);
		button("pointerdown", text);
		expect(host()?.querySelectorAll(".octo-ring")).toHaveLength(1);
		await waitFor(() => expect(drawing()).toMatchObject({ held: true, dragging: false }));
		move(text, 330, 300, "mouse", 1);
		await waitFor(() => expect(drawing()).toMatchObject({ dragging: true }));
		button("pointerup", text);
		await waitFor(() => expect(drawing()).toMatchObject({ held: false, dragging: false }));
		await waitFor(() => expect(host()?.querySelector(".octo-ring")).toBeNull());
	});

	it("lets go when the button came up where the page could not see it", async () => {
		octoCursor.set(true);
		open();
		await waitFor(() => expect(scene.draw).toHaveBeenCalled());
		const text = screen.getByText("Text");
		move(text, 300, 300);
		button("pointerdown", text);
		move(text, 330, 300);
		await waitFor(() => expect(drawing()).toMatchObject({ held: false, dragging: false }));
	});

	it("goes on top again for every dialog that opens, also over another one", async () => {
		octoCursor.set(true);
		open();
		await waitFor(() => expect(scene.draw).toHaveBeenCalled());
		move(document.body, 300, 300);
		const raised = vi.mocked(HTMLElement.prototype.showPopover);
		for (const place of ["append", "prepend"] as const) {
			const before = raised.mock.calls.length;
			const dialog = document.createElement("dialog");
			dialog.setAttribute("open", "");
			document.body[place](dialog);
			await waitFor(() => expect(raised.mock.calls.length).toBe(before + 1));
		}
		for (const dialog of document.querySelectorAll("dialog")) dialog.remove();
	});

	it("comes back with the dot, not with an arm that is no longer there", async () => {
		octoCursor.set(true);
		open();
		await waitFor(() => expect(scene.draw).toHaveBeenCalled());
		scene.draw.mockReturnValue({ attached: true, settling: false });
		move(screen.getByRole("button", { name: "Save" }), 300, 300);
		await waitFor(() => expect(host()?.hasAttribute("data-attached")).toBe(true));
		fireEvent(root, new PointerEvent("pointerleave"));
		expect(host()?.hasAttribute("data-attached")).toBe(false);
	});

	it("turns mint from Settings, at once", async () => {
		octoCursor.set(true);
		open();
		await waitFor(() => expect(scene.draw).toHaveBeenCalled());
		move(document.body, 5, 5);
		await waitFor(() => expect(drawing().mint).toBe(false));
		fireEvent.click(screen.getByRole("button", { name: /mint/i }));
		await waitFor(() => expect(drawing().mint).toBe(true));
		expect(localStorage.getItem("antasena:octo-mint")).toBe("true");
	});

	it("juggles while the page has been waiting for a while", async () => {
		octoCursor.set(true);
		open(true);
		await waitFor(() => expect(scene.draw).toHaveBeenCalled());
		move(document.body, 200, 200);
		await waitFor(() => expect(drawing().shot.clip).toBe(CLIP.loading), { timeout: 2000 });
	});

	it("steps aside for touch and when the mouse leaves the window", async () => {
		octoCursor.set(true);
		open();
		await waitFor(() => expect(scene.draw).toHaveBeenCalled());
		move(document.body, 1, 1);
		move(document.body, 2, 2, "touch");
		expect(standingIn()).toBe(false);
		move(document.body, 3, 3);
		expect(standingIn()).toBe(true);
		fireEvent(root, new PointerEvent("pointerleave"));
		expect(standingIn()).toBe(false);
	});

	it("keeps the native pointer when the system asks for reduced motion", async () => {
		reduced = true;
		octoCursor.set(true);
		open();
		await act(async () => {});
		expect(scene.create).not.toHaveBeenCalled();
		expect(screen.getByRole("status").textContent).toMatch(/reduced motion/);
	});

	it("keeps the native pointer and says so when Delta cannot be drawn", async () => {
		scene.create.mockRejectedValue(new Error("no WebGL"));
		octoCursor.set(true);
		open();
		await waitFor(() =>
			expect(screen.getByRole("status").textContent).toMatch(/could not start/),
		);
		move(document.body, 1, 1);
		expect(standingIn()).toBe(false);
	});

	it("gives the native pointer back when drawing fails later", async () => {
		octoCursor.set(true);
		open();
		await waitFor(() => expect(scene.draw).toHaveBeenCalled());
		move(document.body, 1, 1);
		scene.draw.mockImplementation(() => {
			throw new Error("lost");
		});
		await waitFor(() => expect(standingIn()).toBe(false));
		expect(scene.dispose).toHaveBeenCalledTimes(1);
	});

	it("releases a scene that finished loading after it was turned off", async () => {
		let finish = (_scene: unknown) => {};
		scene.create.mockReturnValue(
			new Promise((resolve) => {
				finish = resolve;
			}),
		);
		octoCursor.set(true);
		const view = open();
		await waitFor(() => expect(scene.create).toHaveBeenCalled());
		view.unmount();
		await act(async () => finish({ draw: scene.draw, dispose: scene.dispose }));
		expect(scene.dispose).toHaveBeenCalledTimes(1);
		expect(scene.draw).not.toHaveBeenCalled();
	});
});
