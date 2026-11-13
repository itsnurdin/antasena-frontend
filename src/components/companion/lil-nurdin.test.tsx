import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { clampPosition, LilNurdinCompanion } from "./lil-nurdin";
import { boundPosition, planRun } from "./pet-motion";
import { PetSprite } from "./pet-sprite";

const fetch = vi.fn();
function view() {
	const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
	return render(
		<QueryClientProvider client={client}>
			<LilNurdinCompanion />
		</QueryClientProvider>,
	);
}
beforeEach(() => {
	localStorage.clear();
	vi.useFakeTimers();
	vi.stubGlobal("fetch", fetch);
	vi.stubGlobal(
		"matchMedia",
		vi.fn().mockReturnValue({
			matches: false,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
		}),
	);
});
afterEach(() => {
	cleanup();
	vi.useRealTimers();
	vi.resetAllMocks();
	vi.unstubAllGlobals();
});

it("reacts to petting without opening a dialog or calling any backend", () => {
	view();
	fireEvent.click(screen.getByTestId("pet-sprite").closest("button") as HTMLButtonElement);
	expect(screen.queryByRole("dialog")).toBeNull();
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toMatch(/^happy:/);
	expect(fetch).not.toHaveBeenCalled();
});

it("roams using the supplied running frames after an idle pause", () => {
	view();
	act(() => vi.advanceTimersByTime(3500));
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toMatch(
		/^run-(left|right):/,
	);
	expect(fetch).not.toHaveBeenCalled();
});

it("works without a QueryClient or model connection", () => {
	render(<LilNurdinCompanion />);
	expect(screen.getByTestId("pet-sprite")).toBeTruthy();
	expect(fetch).not.toHaveBeenCalled();
});

it("stops to wave on hover, then resumes roaming after the pointer leaves", () => {
	view();
	act(() => vi.advanceTimersByTime(3000));
	fireEvent.pointerEnter(screen.getByTestId("hover-pet"), { pointerType: "mouse" });
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toMatch(/^wave:/);
	expect(screen.getByTestId("hover-pet").style.transition).toBe("none");
	act(() => vi.advanceTimersByTime(5000));
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toMatch(/^wave:/);
	fireEvent.pointerLeave(screen.getByTestId("hover-pet"));
	act(() => vi.advanceTimersByTime(2700));
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toMatch(/^run-/);
});

it("freezes at the visible position rather than jumping to the run destination", () => {
	view();
	act(() => vi.advanceTimersByTime(2700));
	const body = screen.getByTestId("hover-pet");
	vi.spyOn(body, "getBoundingClientRect").mockReturnValue({
		x: 0,
		y: 0,
		left: 0,
		top: 0,
		right: window.innerWidth - 70,
		bottom: window.innerHeight - 20,
		width: 120,
		height: 158,
		toJSON: () => ({}),
	});
	fireEvent.pointerEnter(body, { pointerType: "mouse" });
	expect(body.style.transform).toBe("translate3d(-70px, -20px, 0)");
	expect(body.style.transition).toBe("none");
});

it("pauses both travel and frames, and preserves visibility and pause preferences", () => {
	const ui = view();
	act(() => vi.advanceTimersByTime(2700));
	fireEvent.click(screen.getByRole("button", { name: "Pause Lil Nurdin animation" }));
	const position = screen.getByTestId("hover-pet").style.transform;
	act(() => vi.advanceTimersByTime(10_000));
	expect(screen.getByTestId("hover-pet").style.transform).toBe(position);
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("idle:0");
	fireEvent.click(screen.getByRole("button", { name: "Hide pet" }));
	expect(screen.queryByTestId("pet-sprite")).toBeNull();
	ui.unmount();
	view();
	expect(screen.getByRole("button", { name: "Show Lil Nurdin" })).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Show Lil Nurdin" }));
	expect(screen.getByRole("button", { name: "Resume Lil Nurdin animation" })).toBeTruthy();
	fireEvent.click(screen.getByRole("button", { name: "Resume Lil Nurdin animation" }));
	act(() => vi.advanceTimersByTime(2700));
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toMatch(/^run-/);
});

it("honors reduced motion for travel and sprites", () => {
	vi.mocked(window.matchMedia).mockReturnValue({
		matches: true,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
	} as unknown as MediaQueryList);
	view();
	act(() => vi.advanceTimersByTime(20_000));
	expect(screen.getByTestId("hover-pet").style.transform).toBe("translate3d(-20px, -20px, 0)");
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("idle:0");
});

it("stops in a hidden tab and restarts when visible", () => {
	view();
	act(() => vi.advanceTimersByTime(2700));
	const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
	fireEvent(document, new Event("visibilitychange"));
	expect(screen.getByTestId("hover-pet").style.transition).toBe("none");
	act(() => vi.advanceTimersByTime(10_000));
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe("idle:0");
	hidden.mockReturnValue(false);
	fireEvent(document, new Event("visibilitychange"));
	act(() => vi.advanceTimersByTime(2700));
	expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toMatch(/^run-/);
	hidden.mockRestore();
});

it("drags and supports keyboard placement without triggering a petting reaction", () => {
	view();
	const pet = screen.getByRole("button", { name: /^Pet Lil Nurdin/ });
	Object.defineProperties(pet, {
		setPointerCapture: { value: vi.fn() },
		hasPointerCapture: { value: () => true },
		releasePointerCapture: { value: vi.fn() },
	});
	fireEvent.pointerDown(pet, { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
	fireEvent.pointerMove(pet, { pointerId: 1, clientX: 70, clientY: 80 });
	fireEvent.pointerUp(pet, { pointerId: 1 });
	fireEvent.click(pet, { detail: 1 });
	expect(screen.getByTestId("hover-pet").style.transform).toBe("translate3d(-50px, -40px, 0)");
	expect(screen.queryByText("Happy to see you!")).toBeNull();
	fireEvent.keyDown(pet, { key: "ArrowLeft" });
	expect(screen.getByTestId("hover-pet").style.transform).toBe("translate3d(-66px, -40px, 0)");
	fireEvent.keyDown(pet, { key: "Home" });
	expect(screen.getByTestId("hover-pet").style.transform).toBe("translate3d(-20px, -20px, 0)");
	expect(
		JSON.parse(localStorage.getItem("antasena:lil-nurdin:preferences:v1") || "{}").right,
	).toBe(20);
});

it("clamps restored positions and recovers invalid preference storage", () => {
	localStorage.setItem("antasena:lil-nurdin:preferences:v1", '{"right":999999,"bottom":-20}');
	const ui = view();
	expect(screen.getByTestId("hover-pet").style.transform).toBe(
		`translate3d(${-clampPosition({ right: 999999, bottom: -20 }).right}px, -8px, 0)`,
	);
	ui.unmount();
	localStorage.setItem("antasena:lil-nurdin:preferences:v1", "broken-json");
	view();
	expect(screen.getByTestId("hover-pet").style.transform).toBe("translate3d(-20px, -20px, 0)");
});

it("keeps only the original preference keys and does not persist automatic travel", () => {
	view();
	const saved = localStorage.getItem("antasena:lil-nurdin:preferences:v1");
	act(() => vi.advanceTimersByTime(3500));
	expect(localStorage.getItem("antasena:lil-nurdin:preferences:v1")).toBe(saved);
	expect(Object.keys(JSON.parse(saved || "{}"))).toEqual([
		"visible",
		"paused",
		"right",
		"bottom",
	]);
});

it("keeps the hover bubble below a pet positioned near the top edge", () => {
	localStorage.setItem("antasena:lil-nurdin:preferences:v1", '{"right":8,"bottom":999999}');
	view();
	fireEvent.pointerEnter(screen.getByTestId("hover-pet"), { pointerType: "mouse" });
	expect(screen.getByRole("tooltip").className).toContain("top-full");
	expect(screen.getByRole("tooltip").className).toContain("w-[120px]");
});

it("plans both directions, turns at the edges and stays in narrow viewports", () => {
	expect(planRun({ right: 20, bottom: 20 }, 960, () => 0).mood).toBe("run-left");
	expect(planRun({ right: 300, bottom: 20 }, 960, () => 0.9).mood).toBe("run-right");
	expect(planRun({ right: 8, bottom: 20 }, 960, () => 0.9).mood).toBe("run-left");
	for (const width of [120, 136, 320, 960])
		for (const sample of [0, 0.3, 0.9]) {
			const step = planRun({ right: 9999, bottom: 20 }, width, () => sample);
			expect(step.position.right).toBeGreaterThanOrEqual(8);
			expect(step.position.right).toBeLessThanOrEqual(Math.max(8, width - 128));
			expect(step.duration).toBeGreaterThanOrEqual(0);
		}
	expect(boundPosition({ right: -100, bottom: 9999 }, 320, 568)).toEqual({
		right: 8,
		bottom: 400,
	});
});

it.each(["run-left", "run-right"] as const)(
	"plays all eight %s frames without blank tiles",
	(mood) => {
		render(<PetSprite mood={mood} />);
		for (let frame = 0; frame < 8; frame++) {
			expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe(
				`${mood}:${frame}`,
			);
			act(() => vi.advanceTimersByTime(95));
		}
		expect(screen.getByTestId("pet-sprite").getAttribute("data-frame")).toBe(`${mood}:0`);
		expect(screen.getByTestId("hoodie-patch").style.backgroundImage).toContain("dci-logo.png");
	},
);
