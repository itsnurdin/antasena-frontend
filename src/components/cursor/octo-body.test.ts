import { describe, expect, it } from "vitest";
import { createBody, type Leash, type Point, park } from "./octo-body";

const view = { width: 1000, height: 800 };
const away = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function walk(body: ReturnType<typeof createBody>, pointer: Point, leash: Leash, seconds = 2) {
	for (let i = 0; i < seconds * 60; i++) body.step({ pointer, leash, view, dt: 1 / 60 });
	return { ...body.at };
}

describe("where Delta stands", () => {
	it("starts beside the pointer and comes along when it goes too far", () => {
		const body = createBody();
		expect(away(walk(body, { x: 400, y: 400 }, "free", 0.02), { x: 400, y: 400 })).toBeCloseTo(
			52,
		);
		const there = walk(body, { x: 700, y: 400 }, "free");
		expect(away(there, { x: 700, y: 400 })).toBeCloseTo(52, 0);
		// He trails behind instead of running ahead.
		expect(there.x).toBeLessThan(700);
		expect(body.moving).toBe(false);
	});

	it("stays put while the pointer runs down a menu within his reach", () => {
		const body = createBody();
		const start = walk(body, { x: 400, y: 300 }, "reach");
		const end = { x: 400, y: start.y > 300 ? 270 : 370 };
		expect(walk(body, end, "reach")).toEqual(start);
	});

	it("makes room when the pointer comes to where he is", () => {
		const body = createBody();
		const at = walk(body, { x: 400, y: 400 }, "free");
		expect(away(walk(body, at, "free"), at)).toBeGreaterThan(42);
	});

	it.each([
		{ x: 1, y: 1 },
		{ x: 999, y: 1 },
		{ x: 1, y: 799 },
		{ x: 999, y: 799 },
		{ x: 500, y: 2 },
	])("is wholly on screen and off the pointer in the corner $x,$y", (pointer) => {
		const at = walk(createBody(), pointer, "reach");
		expect(at.x).toBeGreaterThanOrEqual(46);
		expect(at.x).toBeLessThanOrEqual(954);
		expect(at.y).toBeGreaterThanOrEqual(46);
		expect(at.y).toBeLessThanOrEqual(768);
		expect(away(at, pointer)).toBeGreaterThan(54);
	});

	it("does not stand on a small target, or on others when there is an empty place", () => {
		const pointer = { x: 300, y: 300 };
		const target = { x: 200, y: 285, width: 200, height: 30 };
		const spot = park({
			from: { x: 380, y: 300 },
			pointer,
			distances: [78],
			view,
			avoid: target,
		});
		expect(Math.abs(spot.y - 300)).toBeGreaterThan(40);
		const crowd = (_x: number, y: number) => (y > 300 ? 1 : 0);
		const clear = park({
			from: { x: 300, y: 380 },
			pointer,
			distances: [78, 108, 138],
			view,
			avoid: target,
			crowd,
		});
		expect(clear.y).toBeLessThan(260);
	});

	it("walks in strides when the pointer moves on slowly, and stands still in between", () => {
		const body = createBody();
		walk(body, { x: 300, y: 100 }, "reach");
		let moved = 0;
		const frames = 600;
		for (let i = 0; i < frames; i++) {
			body.step({ pointer: { x: 300, y: 100 + i }, leash: "reach", view, dt: 1 / 60 });
			if (body.moving) moved++;
		}
		expect(moved / frames).toBeLessThan(0.55);
		expect(away(body.at, { x: 300, y: 700 })).toBeLessThan(200);
	});

	it("steps off a menu that opens underneath him, once", () => {
		const body = createBody();
		const pointer = { x: 400, y: 400 };
		let menu = { x: 0, y: 0, width: 0, height: 0 };
		const crowd = (x: number, y: number) =>
			x > menu.x && x < menu.x + menu.width && y > menu.y && y < menu.y + menu.height ? 1 : 0;
		const step = () =>
			body.step({ pointer, leash: "reach", view, dt: 1 / 60, crowd, check: true });
		for (let i = 0; i < 10; i++) step();
		const before = { ...body.at };
		menu = { x: before.x - 60, y: before.y - 60, width: 120, height: 120 };
		for (let i = 0; i < 120; i++) step();
		expect(away(body.at, before)).toBeGreaterThan(50);
		expect(body.moving).toBe(false);
	});

	it("stays off a text field, however large", () => {
		const body = createBody();
		const target = { x: 100, y: 385, width: 800, height: 60 };
		for (let i = 0; i < 60; i++)
			body.step({ pointer: { x: 400, y: 415 }, leash: "field", view, dt: 1 / 60, target });
		expect(body.at.y + 32 <= 385 || body.at.y - 32 >= 445).toBe(true);
	});

	it("moves the same way at any frame rate", () => {
		const at = [30, 120].map((rate) => {
			const body = createBody();
			body.step({ pointer: { x: 200, y: 400 }, leash: "free", view, dt: 1 / rate });
			for (let i = 0; i < rate * 0.2; i++)
				body.step({ pointer: { x: 600, y: 400 }, leash: "free", view, dt: 1 / rate });
			return body.at.x;
		});
		expect(at[0]).toBeCloseTo(at[1], 3);
	});

	it("stays where he fell while he is dizzy", () => {
		const body = createBody();
		const at = walk(body, { x: 400, y: 400 }, "free");
		for (let i = 0; i < 30; i++)
			body.step({ pointer: { x: 520, y: 400 }, leash: "free", view, dt: 1 / 60, stay: true });
		expect(body.at).toEqual(at);
	});
});
