import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CursorSetting } from "./cursor-setting";
import { OctoCursor } from "./octo-cursor";
import { octoCursor, setOctoFailed } from "./octo-preference";

const scene = vi.hoisted(() => ({ create: vi.fn(), draw: vi.fn(), dispose: vi.fn() }));
vi.mock("./octo-scene", () => ({ createOctoScene: scene.create }));

const root = document.documentElement;
let reduced = false;
const standingIn = () => root.classList.contains("octo-cursor-on");
const host = () => document.querySelector<HTMLElement>(".octo-cursor");

function move(target: Element, x: number, y: number, pointerType = "mouse") {
	fireEvent(
		target,
		new PointerEvent("pointermove", { bubbles: true, clientX: x, clientY: y, pointerType }),
	);
}

beforeEach(() => {
	reduced = false;
	scene.create.mockReset().mockResolvedValue({ draw: scene.draw, dispose: scene.dispose });
	scene.draw.mockReset();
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
		setOctoFailed(false);
	});
	localStorage.clear();
	vi.restoreAllMocks();
});

function open() {
	return render(
		<>
			<CursorSetting />
			<button type="button">Save</button>
			<OctoCursor />
		</>,
	);
}
const box = () => screen.getByRole("button", { name: /octo/i });

describe("Octo pointer", () => {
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
		expect(host()?.style.transform).toBe("translate(40px, 60px)");
		expect(host()?.hasAttribute("data-target")).toBe(true);
		expect(host()?.getAttribute("aria-hidden")).toBe("true");

		fireEvent.click(box());
		expect(standingIn()).toBe(false);
		expect(host()).toBeNull();
		expect(scene.dispose).toHaveBeenCalledTimes(1);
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

	it("keeps the native pointer and says so when Octo cannot be drawn", async () => {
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
