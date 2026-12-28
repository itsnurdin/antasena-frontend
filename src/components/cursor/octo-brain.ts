/** What Octo does for what the pointer does. No drawing here, so it can be tested without WebGL. */

/** Positions in the rig's clip list (`octo/motion.js`). */
export const CLIP = {
	idle: 0,
	crawl: 1,
	jet: 2,
	perch: 3,
	sleep: 6,
	wake: 7,
	leftClick: 8,
	rightClick: 9,
	middleClick: 10,
	roll: 15,
} as const;

/** The clips are drawn for 12 poses a second. */
export const FPS = 12;
/** Pointer speed in CSS pixels a second. */
const CRAWL_FROM = 30;
const JET_FROM = 1100;
export const SLEEP_AFTER_MS = 20_000;

/** Length of the clips that play once and then give way to what the pointer is doing. */
const ONCE: Record<number, number> = {
	[CLIP.wake]: 16,
	[CLIP.leftClick]: 16,
	[CLIP.rightClick]: 16,
	[CLIP.middleClick]: 20,
	[CLIP.roll]: 20,
};
/** A click skips the wind-up, so the arm lands a quarter of a second after the button. */
const CLICK_START = 5;

export interface Shot {
	clip: number;
	/** Counts from 1. Looping clips count on and the rig wraps them. */
	frame: number;
	/** Radians, 0 faces the reader, a quarter turn faces right. */
	heading: number;
	reverse: boolean;
}

/** Turn part of the way from one angle to another, the short way round. */
export function turn(from: number, to: number, share: number): number {
	const gap = Math.atan2(Math.sin(to - from), Math.cos(to - from));
	return from + gap * share;
}

export function createBrain(now: number) {
	const shot: Shot = { clip: CLIP.idle, frame: 1, heading: 0, reverse: false };
	let speed = 0;
	let goal = 0;
	let lastActive = now;

	function start(clip: number, frame = 1, reverse = false) {
		shot.clip = clip;
		shot.frame = frame;
		shot.reverse = reverse;
	}

	return {
		press(button: number, at: number) {
			lastActive = at;
			const clip = [CLIP.leftClick, CLIP.middleClick, CLIP.rightClick][button];
			if (clip !== undefined) start(clip, CLICK_START);
		},
		scroll(deltaY: number, at: number) {
			lastActive = at;
			// One turn at a time: a wheel sends many events, and a click is worth finishing.
			if (deltaY && !(shot.clip in ONCE)) start(CLIP.roll, 1, deltaY < 0);
		},
		/** Advance one pose. `dx`, `dy` is how far the pointer went since the last one, `dt` in seconds. */
		tick(input: {
			dx: number;
			dy: number;
			dt: number;
			now: number;
			overTarget: boolean;
		}): Shot {
			const { dx, dy, dt } = input;
			const distance = Math.hypot(dx, dy);
			speed = (speed + distance / Math.max(dt, 0.001)) / 2;
			if (distance > 0) lastActive = input.now;
			if (distance > 2) goal = Math.atan2(dx, dy);

			const length = ONCE[shot.clip];
			if (length !== undefined && shot.frame < length) {
				shot.frame += 1;
			} else {
				let next: number = CLIP.idle;
				if (speed > JET_FROM) next = CLIP.jet;
				else if (speed > CRAWL_FROM) next = CLIP.crawl;
				else if (input.now - lastActive > SLEEP_AFTER_MS) next = CLIP.sleep;
				else if (input.overTarget) next = CLIP.perch;
				// A nudge wakes him first, however fast it was.
				if (shot.clip === CLIP.sleep && next !== CLIP.sleep) next = CLIP.wake;
				if (next === shot.clip) shot.frame += 1;
				else start(next);
			}
			const travelling = shot.clip === CLIP.crawl || shot.clip === CLIP.jet;
			shot.heading = turn(shot.heading, travelling ? goal : 0, 0.4);
			return { ...shot };
		},
	};
}
