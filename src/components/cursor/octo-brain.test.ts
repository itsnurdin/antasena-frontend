import { describe, expect, it } from "vitest";
import { clips } from "./octo/motion";
import { CLIP, createBrain, FPS, SLEEP_AFTER_MS, turn } from "./octo-brain";

const DT = 1 / FPS;

function setup() {
	const brain = createBrain(0);
	let now = 0;
	function tick(change: { dx?: number; dy?: number; overTarget?: boolean } = {}) {
		now += DT * 1000;
		return brain.tick({ dx: 0, dy: 0, overTarget: false, dt: DT, now, ...change });
	}
	function run(count: number, change?: Parameters<typeof tick>[0]) {
		let shot = tick(change);
		for (let i = 1; i < count; i++) shot = tick(change);
		return shot;
	}
	return {
		tick,
		run,
		press: (button: number) => brain.press(button, now),
		scroll: (deltaY: number) => brain.scroll(deltaY, now),
	};
}

describe("Octo's reactions", () => {
	it("names the clips of the rig", () => {
		const names = Object.entries(CLIP).map(([key, index]) => [key, clips[index].name]);
		expect(names).toEqual([
			["idle", "Idle"],
			["crawl", "Crawl"],
			["jet", "Jet"],
			["perch", "Perch"],
			["sleep", "Sleep"],
			["wake", "Wake up"],
			["leftClick", "Left arm"],
			["rightClick", "Right arm"],
			["middleClick", "All arms"],
			["roll", "Roll"],
		]);
	});

	it("crawls, jets, and settles when the pointer stops", () => {
		const { run } = setup();
		expect(run(4, { dx: 20 }).clip).toBe(CLIP.crawl);
		expect(run(4, { dx: 200 }).clip).toBe(CLIP.jet);
		const rest = run(20);
		expect(rest.clip).toBe(CLIP.idle);
		expect(rest.heading).toBeCloseTo(0, 2);
	});

	it("faces the way it travels", () => {
		expect(setup().run(15, { dx: 20 }).heading).toBeCloseTo(Math.PI / 2, 2);
		expect(setup().run(15, { dx: -20 }).heading).toBeCloseTo(-Math.PI / 2, 2);
		expect(setup().run(15, { dy: 20 }).heading).toBeCloseTo(0, 2);
		expect(Math.abs(setup().run(20, { dy: -20 }).heading)).toBeCloseTo(Math.PI, 2);
	});

	it("turns the short way round", () => {
		expect(turn(3, -3, 1)).toBeCloseTo(2 * Math.PI - 3);
	});

	it("perches on something clickable", () => {
		expect(setup().run(2, { overTarget: true }).clip).toBe(CLIP.perch);
	});

	it.each([
		[0, CLIP.leftClick],
		[1, CLIP.middleClick],
		[2, CLIP.rightClick],
	])("button %i plays its arm once", (button, clip) => {
		const { press, tick, run } = setup();
		press(button);
		expect(tick().clip).toBe(clip);
		expect(run(clips[clip].frames).clip).toBe(CLIP.idle);
	});

	it("ignores extra mouse buttons", () => {
		const { press, tick } = setup();
		press(3);
		expect(tick().clip).toBe(CLIP.idle);
	});

	it("rolls with the wheel, one whole turn at a time", () => {
		const { scroll, tick } = setup();
		scroll(-10);
		const first = tick();
		scroll(10);
		const second = tick();
		expect(first).toMatchObject({ clip: CLIP.roll, reverse: true });
		expect(second).toMatchObject({ clip: CLIP.roll, reverse: true, frame: first.frame + 1 });
	});

	it("falls asleep when left alone and wakes up on a nudge", () => {
		const { run, tick } = setup();
		expect(run(Math.ceil((SLEEP_AFTER_MS / 1000) * FPS) + 2).clip).toBe(CLIP.sleep);
		expect(tick({ dx: 150 }).clip).toBe(CLIP.wake);
		expect(run(17).clip).toBe(CLIP.idle);
	});
});
