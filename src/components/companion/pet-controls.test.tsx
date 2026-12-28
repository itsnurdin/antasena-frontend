import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { HOVER_COOLDOWN_MS, IDLE_REACTION_MS, LilNurdinCompanion } from "./lil-nurdin";
import { loadPreferences, PREFERENCES_KEY } from "./pet-preferences";

vi.mock("next/navigation", () => ({
	usePathname: () => "/catalog",
	useSearchParams: () => new URLSearchParams(),
}));

function media(matches: boolean) {
	vi.stubGlobal(
		"matchMedia",
		vi.fn().mockReturnValue({
			matches,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
		}),
	);
}
function view() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<QueryClientProvider client={client}>
			<LilNurdinCompanion />
		</QueryClientProvider>,
	);
}
const frame = () => screen.getByTestId("pet-sprite").getAttribute("data-frame");
const petButton = () => screen.getByRole("button", { name: /Ask Lil Nurdin\. Drag/ });
function openSettings() {
	fireEvent.click(screen.getByRole("button", { name: "Lil Nurdin settings" }));
	return screen.getByRole("dialog", { name: "Lil Nurdin settings" });
}

beforeEach(() => {
	localStorage.clear();
	media(false);
});
afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.restoreAllMocks();
	vi.unstubAllGlobals();
});

it("opens a labelled settings dialog with focus inside and closes on Escape", () => {
	view();
	const toggle = screen.getByRole("button", { name: "Lil Nurdin settings" });
	expect(toggle.getAttribute("aria-expanded")).toBe("false");
	const dialog = openSettings();
	expect(toggle.getAttribute("aria-expanded")).toBe("true");
	expect(toggle.getAttribute("aria-controls")).toBe(dialog.id);
	expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Small" }));
	fireEvent.keyDown(document.activeElement as Element, { key: "Escape" });
	expect(screen.queryByRole("dialog", { name: "Lil Nurdin settings" })).toBeNull();
	expect(document.activeElement).toBe(toggle);
});

it("changes size, keeps the pet on screen and remembers the choice", () => {
	const { unmount } = view();
	openSettings();
	fireEvent.click(screen.getByRole("radio", { name: "Large" }));
	expect(screen.getByTestId("pet-container").dataset.size).toBe("large");
	expect(petButton().firstElementChild?.getAttribute("style")).toContain("width: 150px");
	fireEvent.click(screen.getByRole("radio", { name: "Small" }));
	expect(petButton().firstElementChild?.getAttribute("style")).toContain("width: 90px");
	unmount();
	view();
	expect(screen.getByTestId("pet-container").dataset.size).toBe("small");
	expect(JSON.parse(localStorage.getItem(PREFERENCES_KEY) || "{}").size).toBe("small");
});

it("resets position and hides from the menu, returning focus to the header button", () => {
	view();
	fireEvent.keyDown(petButton(), { key: "ArrowUp" });
	expect(petButton().parentElement?.style.bottom).toBe("36px");
	openSettings();
	fireEvent.click(screen.getByRole("button", { name: "Reset position" }));
	expect(petButton().parentElement?.style.bottom).toBe("20px");
	const hide = screen.getByRole("button", { name: "Hide pet" });
	expect(hide.getAttribute("aria-describedby")).toBeTruthy();
	fireEvent.click(hide);
	expect(screen.queryByTestId("pet-sprite")).toBeNull();
	const show = screen.getByRole("button", { name: "Show Lil Nurdin" });
	expect(document.activeElement).toBe(show);
	fireEvent.click(show);
	expect(screen.getByTestId("pet-sprite")).toBeTruthy();
});

it("plays hover and idle reactions with a hover cool-down", () => {
	vi.useFakeTimers();
	view();
	fireEvent.pointerEnter(petButton(), { pointerType: "mouse" });
	expect(frame()).toBe("curious:0");
	act(() => vi.advanceTimersByTime(1080));
	expect(frame()).toBe("idle:0");
	fireEvent.pointerEnter(petButton(), { pointerType: "mouse" });
	expect(frame()).toBe("idle:0");
	fireEvent.pointerEnter(petButton(), { pointerType: "touch" });
	expect(frame()).toBe("idle:0");
	act(() => vi.advanceTimersByTime(IDLE_REACTION_MS - 1080));
	expect(frame()).toBe("happy:0");
	act(() => vi.advanceTimersByTime(900));
	expect(frame()).toMatch(/^idle:/);
	act(() => vi.advanceTimersByTime(HOVER_COOLDOWN_MS));
	fireEvent.pointerEnter(petButton(), { pointerType: "mouse" });
	expect(frame()).toBe("curious:0");
});

it("quiet mode suppresses unsolicited reactions but still answers direct moves", () => {
	localStorage.setItem(PREFERENCES_KEY, JSON.stringify({ quiet: true }));
	vi.useFakeTimers();
	view();
	fireEvent.pointerEnter(petButton(), { pointerType: "mouse" });
	expect(frame()).toBe("idle:0");
	fireEvent.pointerMove(window, { pointerType: "mouse", clientX: 0, clientY: 0 });
	act(() => vi.advanceTimersByTime(IDLE_REACTION_MS * 2));
	expect(frame()).toMatch(/^idle:/);
	fireEvent.keyDown(petButton(), { key: "ArrowLeft" });
	expect(frame()).toBe("running-left:0");
	act(() => vi.advanceTimersByTime(400));
	expect(frame()).toMatch(/^idle:/);
	openSettings();
	expect((screen.getByRole("checkbox", { name: /Quiet mode/ }) as HTMLInputElement).checked).toBe(
		true,
	);
});

it("manual reduced motion keeps every pose still and skips reactions", () => {
	vi.useFakeTimers();
	view();
	openSettings();
	fireEvent.click(screen.getByRole("checkbox", { name: /Reduce motion/ }));
	fireEvent.keyDown(document.activeElement as Element, { key: "Escape" });
	fireEvent.pointerEnter(petButton(), { pointerType: "mouse" });
	fireEvent.keyDown(petButton(), { key: "ArrowLeft" });
	act(() => vi.advanceTimersByTime(IDLE_REACTION_MS + 1000));
	expect(frame()).toBe("idle:0");
	expect(JSON.parse(localStorage.getItem(PREFERENCES_KEY) || "{}").reduceMotion).toBe(true);
});

it("honors the system reduced-motion preference by default", () => {
	media(true);
	view();
	openSettings();
	const box = screen.getByRole("checkbox", { name: /Reduce motion/ }) as HTMLInputElement;
	expect(box.checked).toBe(true);
	expect(box.disabled).toBe(true);
	expect(screen.getByText(/your system asks for reduced motion/)).toBeTruthy();
});

it("works with blocked storage and rejects malformed values", () => {
	vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
		throw new Error("blocked");
	});
	vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
		throw new Error("blocked");
	});
	view();
	expect(screen.getByTestId("pet-container").dataset.size).toBe("small");
	openSettings();
	fireEvent.click(screen.getByRole("radio", { name: "Large" }));
	expect(screen.getByTestId("pet-container").dataset.size).toBe("large");
	vi.restoreAllMocks();
	localStorage.setItem(
		PREFERENCES_KEY,
		JSON.stringify({ size: "huge", quiet: "yes", reduceMotion: 1, right: "x" }),
	);
	expect(loadPreferences()).toMatchObject({
		size: "small",
		quiet: false,
		reduceMotion: false,
		// 121 pixels or more: clear of the section strip of a record.
		right: 130,
	});
	localStorage.setItem(PREFERENCES_KEY, "[1,2]");
	expect(loadPreferences().visible).toBe(true);
});
