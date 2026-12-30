/** What Delta does for what the pointer does. No drawing here, so it can be tested without WebGL. */

/** Positions in the rig's clip list (`octo/motion.js`). */
export const CLIP = {
	idle: 0,
	crawl: 1,
	jet: 2,
	loading: 4,
	sleep: 6,
	wake: 7,
	leftClick: 8,
	rightClick: 9,
	middleClick: 10,
	flop: 11,
	glow: 12,
	roll: 15,
} as const;

/** The clips are drawn for 12 poses a second; the rig fills in what lies between them. */
export const FPS = 12;
/** His own speed in CSS pixels a second. */
const CRAWL_FROM = 40;
const JET_FROM = 620;
export const SLEEP_AFTER_MS = 20_000;

/** Length of the clips that play once and then give way to what the pointer is doing. */
const ONCE: Record<number, number> = {
	[CLIP.wake]: 16,
	[CLIP.leftClick]: 16,
	[CLIP.rightClick]: 16,
	[CLIP.middleClick]: 20,
	[CLIP.flop]: 24,
	[CLIP.glow]: 40,
	[CLIP.roll]: 20,
};
/** A click skips the wind-up, so the arm lands a quarter of a second after the button. */
const CLICK_START = 5;
/** So does a jet: he has left before the wind-up would be over. */
const JET_START = 3.4;
/** Clips that leave no arm free. */
const BUSY: ReadonlySet<number> = new Set([CLIP.roll, CLIP.flop, CLIP.glow, CLIP.middleClick]);

export interface Shot {
	clip: number;
	/** Counts from 1, with fractions. Looping clips count on and the rig wraps them. */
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
	let goal = 0;
	let lastActive = now;

	function start(clip: number, frame = 1, reverse = false) {
		shot.clip = clip;
		shot.frame = frame;
		shot.reverse = reverse;
	}

	return {
		/** Whether an arm is free to reach. */
		get free() {
			return !BUSY.has(shot.clip);
		},
		get asleep() {
			return shot.clip === CLIP.sleep;
		},
		/** Nothing in this clip needs more than its own 12 poses a second. */
		get calm() {
			return shot.clip === CLIP.idle || shot.clip === CLIP.sleep;
		},
		/** Dizzy or delighted: he stays where he is. */
		get staying() {
			return shot.clip === CLIP.flop || shot.clip === CLIP.glow;
		},
		/** The mouse did something, so he does not doze off. */
		stir(at: number) {
			lastActive = at;
		},
		press(button: number, at: number) {
			lastActive = at;
			const clip = [CLIP.leftClick, CLIP.middleClick, CLIP.rightClick][button];
			if (clip !== undefined) start(clip, CLICK_START);
		},
		shake(kind: "gentle" | "hard", at: number) {
			lastActive = at;
			start(kind === "hard" ? CLIP.flop : CLIP.glow);
		},
		scroll(deltaY: number, at: number) {
			lastActive = at;
			// One turn at a time: a wheel sends many events, and a click is worth finishing.
			if (deltaY && !(shot.clip in ONCE)) start(CLIP.roll, 1, deltaY < 0);
		},
		/** Go on by `dt` seconds. `vx`, `vy` is how fast he himself is moving. */
		tick(input: {
			vx: number;
			vy: number;
			dt: number;
			now: number;
			loading: boolean;
			/** An arm is on something, or on its way to it. */
			reaching: boolean;
		}): Shot {
			const { vx, vy, dt } = input;
			const speed = Math.hypot(vx, vy);
			if (speed > CRAWL_FROM) goal = Math.atan2(vx, vy);
			shot.frame += dt * FPS;

			const length = ONCE[shot.clip];
			const clicking = shot.clip === CLIP.leftClick || shot.clip === CLIP.rightClick;
			// A click on nothing is not worth being dragged along for, nor is waving when there is work.
			const cut = clicking && (speed > JET_FROM || input.reaching);
			if (length === undefined || shot.frame >= length || cut) {
				let next: number = CLIP.idle;
				if (speed > JET_FROM) next = CLIP.jet;
				// Past the threshold he keeps crawling until he has nearly stopped.
				else if (speed > (shot.clip === CLIP.crawl ? CRAWL_FROM / 2 : CRAWL_FROM))
					next = CLIP.crawl;
				else if (input.loading) next = CLIP.loading;
				else if (input.now - lastActive > SLEEP_AFTER_MS) next = CLIP.sleep;
				if (shot.clip === CLIP.sleep && next !== CLIP.sleep) next = CLIP.wake;
				if (next !== shot.clip) start(next, next === CLIP.jet ? JET_START : 1);
			}
			const travelling = shot.clip === CLIP.crawl || shot.clip === CLIP.jet;
			// With an arm on something he keeps facing the reader, so that arm is one of the front ones.
			const facing = travelling && !input.reaching ? goal : 0;
			shot.heading = turn(shot.heading, facing, 1 - Math.exp(-7 * dt));
			return { ...shot };
		},
	};
}
