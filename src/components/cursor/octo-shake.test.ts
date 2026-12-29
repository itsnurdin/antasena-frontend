import { describe, expect, it } from "vitest";
import { createShakeWatch, type Shake } from "./octo-shake";

/** Back and forth over `width` pixels, `legs` times, each taking `ms`. */
function shake(width: number, ms: number, legs: number, vertical = false) {
	const watch = createShakeWatch();
	const seen: Shake[] = [];
	let at = 0;
	for (let leg = 0; leg < legs; leg++) {
		for (let step = 1; step <= 5; step++) {
			at += ms / 5;
			const along = (leg % 2 ? 1 - step / 5 : step / 5) * width;
			const kind = vertical ? watch.move(100, along, at) : watch.move(along, 100, at);
			if (kind) seen.push(kind);
		}
	}
	return seen;
}

describe("a shaken mouse", () => {
	it("tells hard from gentle, once for each shake", () => {
		expect(shake(260, 90, 9)).toEqual(["hard"]);
		expect(shake(80, 130, 9)).toEqual(["gentle"]);
		expect(shake(260, 90, 9, true)).toEqual(["hard"]);
	});

	it("is not a hand that trembles, a look back and forth, or a slow search", () => {
		expect(shake(12, 60, 20)).toEqual([]);
		expect(shake(400, 120, 4)).toEqual([]);
		expect(shake(300, 600, 12)).toEqual([]);
	});
});
