/** Tells a shaken mouse from ordinary use: several quick turns back and forth, each of them real travel. */

const WINDOW_MS = 1000;
const TURNS = 5;
/** Shorter moves are a hand that is not quite still. */
const MIN_TRAVEL = 30;
const COOL_DOWN_MS = 2500;
/** Average speed in CSS pixels a second that makes him dizzy instead of happy. */
const HARD = 1500;

export type Shake = "gentle" | "hard";

function createAxis() {
	let from: number | null = null;
	let last = 0;
	let direction = 0;
	let turns: { at: number; travel: number }[] = [];
	return {
		clear() {
			from = null;
			direction = 0;
			turns = [];
		},
		move(value: number, at: number): number | null {
			if (from === null) {
				from = last = value;
				return null;
			}
			const way = Math.sign(value - last);
			if (way && direction && way !== direction) {
				const travel = Math.abs(last - from);
				if (travel >= MIN_TRAVEL) turns.push({ at, travel });
				from = last;
			}
			if (way) direction = way;
			last = value;
			turns = turns.filter((turn) => at - turn.at < WINDOW_MS);
			if (turns.length < TURNS) return null;
			// The first turn only starts the clock.
			const counted = turns.slice(1);
			const seconds = Math.max(0.001, (at - turns[0].at) / 1000);
			return counted.reduce((sum, turn) => sum + turn.travel, 0) / seconds;
		},
	};
}

export function createShakeWatch() {
	const across = createAxis();
	const down = createAxis();
	let quietUntil = 0;
	return {
		clear() {
			across.clear();
			down.clear();
		},
		move(x: number, y: number, at: number): Shake | null {
			const speed = Math.max(across.move(x, at) ?? 0, down.move(y, at) ?? 0);
			if (!speed || at < quietUntil) return null;
			quietUntil = at + COOL_DOWN_MS;
			across.clear();
			down.clear();
			return speed > HARD ? "hard" : "gentle";
		},
	};
}
