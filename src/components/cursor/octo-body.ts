/** Where Octo stands. He is not glued to the pointer: he parks near it and lets an arm do the rest. */

export interface Point {
	x: number;
	y: number;
}
export interface Box extends Point {
	width: number;
	height: number;
}

/** CSS pixels from the pointer: closer than `near` he makes room, further than `far` he comes along. */
const LEASH = {
	free: { near: 42, rest: [52], far: 66 },
	/** Room for the arm, and long enough to run down a menu without moving. */
	reach: { near: 54, rest: [78, 108, 138], far: 165 },
	drag: { near: 54, rest: [78], far: 105 },
} as const;
export type Leash = keyof typeof LEASH;

/** Half of what he covers, legs included. */
const HALF = { x: 46, y: 32 };
/** His head is higher than his legs are low. */
const HEAD = 46;
const STIFFNESS = 15;
/** A target larger than this is a card or a row: he may stand on it. */
const SMALL_AREA = 40_000;

function overlap(at: Point, box: Box): number {
	const across = Math.min(at.x + HALF.x, box.x + box.width) - Math.max(at.x - HALF.x, box.x);
	const down = Math.min(at.y + HALF.y, box.y + box.height) - Math.max(at.y - HALF.y, box.y);
	return Math.max(0, across) * Math.max(0, down);
}

export interface View {
	width: number;
	height: number;
}

function inside(at: Point, view: View): Point {
	return {
		x: Math.max(HALF.x, Math.min(view.width - HALF.x, at.x)),
		y: Math.max(HEAD, Math.min(view.height - HALF.y, at.y)),
	};
}

/** How much a point of the page is in use: 1 for something to click, less for text, 0 for empty. */
export type Crowd = (x: number, y: number) => number;

/** Where his body and legs would cover the page. */
const FEET = [
	[0, -14],
	[-34, 12],
	[34, 12],
	[-16, 22],
	[16, 22],
] as const;

/**
 * The best place to stand near the pointer: a short walk, on screen, beside a small target, and
 * preferably where the page is empty. For an empty place an arm may stretch further.
 */
export function park(input: {
	from: Point;
	pointer: Point;
	distances: readonly number[];
	view: View;
	target?: Box;
	crowd?: Crowd;
}): Point {
	const { from, pointer, distances, view, target, crowd } = input;
	const own = Math.hypot(from.x - pointer.x, from.y - pointer.y);
	const start = own > 1 ? Math.atan2(from.y - pointer.y, from.x - pointer.x) : Math.PI / 4;
	const small = target && target.width * target.height < SMALL_AREA ? target : undefined;
	let best = from;
	let least = Number.POSITIVE_INFINITY;
	for (const distance of distances) {
		for (let step = 0; step < 12; step++) {
			const angle = start + (step * Math.PI) / 6;
			const spot = inside(
				{
					x: pointer.x + distance * Math.cos(angle),
					y: pointer.y + distance * Math.sin(angle),
				},
				view,
			);
			const short = distances[0] - Math.hypot(spot.x - pointer.x, spot.y - pointer.y);
			let cost =
				Math.hypot(spot.x - from.x, spot.y - from.y) * 0.6 +
				(distance - distances[0]) * 0.4 +
				(short > 1 ? short * 12 : 0) +
				(small ? overlap(spot, small) / 12 : 0);
			if (crowd && cost < least)
				for (const [x, y] of FEET) cost += crowd(spot.x + x, spot.y + y) * 34;
			if (cost < least - 0.01) {
				least = cost;
				best = spot;
			}
		}
	}
	return best;
}

export function createBody() {
	const at = { x: 0, y: 0 };
	const velocity = { x: 0, y: 0 };
	let placed = false;
	/** Where he stands relative to the pointer while he is on his way. */
	let side: Point | null = null;

	return {
		at: at as Readonly<Point>,
		velocity: velocity as Readonly<Point>,
		get moving() {
			return side !== null || Math.hypot(velocity.x, velocity.y) > 4;
		},
		/** The pointer went away: next time he starts beside it. */
		leave() {
			placed = false;
		},
		/** `settle` asks him to look for a better place, for example off a new target. */
		step(input: {
			pointer: Point;
			leash: Leash;
			view: View;
			dt: number;
			target?: Box;
			crowd?: Crowd;
			settle?: boolean;
			/** Stay put, for example while he is dizzy. */
			stay?: boolean;
		}) {
			const { pointer, view, target, crowd, dt } = input;
			const { near, rest: distances, far } = LEASH[input.leash];
			if (!placed) {
				placed = true;
				side = null;
				const spot = park({ from: pointer, pointer, distances, view, target, crowd });
				at.x = spot.x;
				at.y = spot.y;
				velocity.x = velocity.y = 0;
				return;
			}
			const distance = Math.hypot(at.x - pointer.x, at.y - pointer.y);
			const blocks =
				input.settle &&
				target &&
				target.width * target.height < SMALL_AREA &&
				overlap(at, target) > HALF.x * HALF.y;
			if (input.stay && distance < 260) side = null;
			else if (blocks || (!side && (distance > far || distance < near))) {
				const spot = park({ from: at, pointer, distances, view, target, crowd });
				side = { x: spot.x - pointer.x, y: spot.y - pointer.y };
			}
			let goal = side ? inside({ x: pointer.x + side.x, y: pointer.y + side.y }, view) : at;
			// The pointer has gone on, and at the edge of the window this side is now too close.
			if (side && Math.hypot(goal.x - pointer.x, goal.y - pointer.y) < near) {
				goal = park({ from: at, pointer, distances, view, target, crowd });
				side = { x: goal.x - pointer.x, y: goal.y - pointer.y };
			}
			// Critically damped: he sets off softly and stops without a wobble, at any frame rate.
			const decay = Math.exp(-STIFFNESS * dt);
			for (const axis of ["x", "y"] as const) {
				const gap = at[axis] - goal[axis];
				const pull = (velocity[axis] + STIFFNESS * gap) * dt;
				velocity[axis] = (velocity[axis] - STIFFNESS * pull) * decay;
				at[axis] = goal[axis] + (gap + pull) * decay;
			}
			if (
				side &&
				Math.hypot(at.x - goal.x, at.y - goal.y) < 1 &&
				Math.hypot(velocity.x, velocity.y) < 12
			)
				side = null;
		},
	};
}
