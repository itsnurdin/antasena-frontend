import { describe, expect, it } from "vitest";
import { clips } from "./octo/motion";
import { CLIP, createBrain, FPS, SLEEP_AFTER_MS, turn } from "./octo-brain";

const DT = 1 / FPS;

function setup() {
	const brain = createBrain(0);
	let now = 0;
	type Change = { vx?: number; vy?: number; reaching?: boolean; loading?: boolean };
	function tick(change: Change = {}) {
		now += DT * 1000;
		if (change.vx || change.vy) brain.stir(now);
		return brain.tick({
			vx: 0,
			vy: 0,
			reaching: false,
			loading: false,
			dt: DT,
			now,
			...change,
		});
	}
	function run(count: number, change?: Parameters<typeof tick>[0]) {
		let shot = tick(change);
		for (let i = 1; i < count; i++) shot = tick(change);
		return shot;
	}
	return {
		brain,
		tick,
		run,
		press: (button: number) => brain.press(button, now),
		scroll: (deltaY: number) => brain.scroll(deltaY, now),
		shake: (kind: "gentle" | "hard") => brain.shake(kind, now),
	};
}

describe("Delta's reactions", () => {
	it("names the clips of the rig", () => {
		const names = Object.entries(CLIP).map(([key, index]) => [key, clips[index].name]);
		expect(names).toEqual([
			["idle", "Idle"],
			["crawl", "Crawl"],
			["jet", "Jet"],
			["loading", "Loading"],
			["sleep", "Sleep"],
			["wake", "Wake up"],
			["leftClick", "Left arm"],
			["rightClick", "Right arm"],
			["middleClick", "All arms"],
			["flop", "Spin and flop"],
			["glow", "Glow and turn"],
			["roll", "Roll"],
		]);
	});

	it("crawls, jets, and settles when the pointer stops", () => {
		const { run } = setup();
		expect(run(4, { vx: 200 }).clip).toBe(CLIP.crawl);
		expect(run(4, { vx: 1500 }).clip).toBe(CLIP.jet);
		const rest = run(20);
		expect(rest.clip).toBe(CLIP.idle);
		expect(rest.heading).toBeCloseTo(0, 2);
	});

	it("faces the way it travels", () => {
		expect(setup().run(15, { vx: 200 }).heading).toBeCloseTo(Math.PI / 2, 2);
		expect(setup().run(15, { vx: -200 }).heading).toBeCloseTo(-Math.PI / 2, 2);
		expect(setup().run(15, { vy: 200 }).heading).toBeCloseTo(0, 2);
		expect(Math.abs(setup().run(20, { vy: -200 }).heading)).toBeCloseTo(Math.PI, 2);
	});

	it("turns the short way round", () => {
		expect(turn(3, -3, 1)).toBeCloseTo(2 * Math.PI - 3);
	});

	it("keeps facing the reader while an arm is on something, so it is a front arm", () => {
		expect(setup().run(15, { vx: 200, reaching: true }).heading).toBeCloseTo(0, 2);
	});

	it("does not wave at nothing when there is something to reach for", () => {
		const { press, tick } = setup();
		press(0);
		expect(tick({ reaching: true }).clip).toBe(CLIP.idle);
	});

	it("juggles while the page waits for data", () => {
		const { run, tick } = setup();
		expect(run(3, { loading: true }).clip).toBe(CLIP.loading);
		expect(tick().clip).toBe(CLIP.idle);
	});

	it.each([
		["hard", CLIP.flop],
		["gentle", CLIP.glow],
	] as const)("a %s shake plays once, with no arm to spare", (kind, clip) => {
		const { brain, shake, tick, run } = setup();
		shake(kind);
		expect(tick({ vx: 2000 }).clip).toBe(clip);
		expect(brain.free).toBe(false);
		expect(brain.staying).toBe(true);
		expect(run(clips[clip].frames).clip).toBe(CLIP.idle);
		expect(brain.free).toBe(true);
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
		expect(tick({ vx: 150 }).clip).toBe(CLIP.wake);
		expect(run(17).clip).toBe(CLIP.idle);
	});
});
