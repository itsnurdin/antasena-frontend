/** Where Delta stands. He is not glued to the pointer: he parks near it and lets an arm do the rest. */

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
	/** Beside a text field, off what is being typed. */
	field: { near: 50, rest: [66, 96, 126], far: 150 },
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

/** How much of the page he covers when he stands at `at`, 0 to 5. */
const load = (at: Point, crowd: Crowd) =>
	FEET.reduce((sum, [x, y]) => sum + crowd(at.x + x, at.y + y), 0);
/** This much more than when he came: something opened underneath him. */
const CROWDED = 1.4;

/**
 * The best place to stand near the pointer: a short walk, on screen, beside a small target, and
 * preferably where the page is empty. For an empty place an arm may stretch further.
 */
export function park(input: {
	from: Point;
	pointer: Point;
	distances: readonly number[];
	view: View;
	/** What he must not stand on. */
	avoid?: Box;
	crowd?: Crowd;
}): Point {
	const { from, pointer, distances, view, avoid, crowd } = input;
	const own = Math.hypot(from.x - pointer.x, from.y - pointer.y);
	const start = own > 1 ? Math.atan2(from.y - pointer.y, from.x - pointer.x) : Math.PI / 4;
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
				(distance - distances[0]) * 0.7 +
				(short > 1 ? short * 12 : 0) +
				(avoid ? overlap(spot, avoid) / 12 : 0);
			if (crowd && cost < least) cost += load(spot, crowd) * 34;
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
	/** Where he is going, on the page: he walks there and stands still, however the pointer moves on. */
	let spot: Point | null = null;
	let covered = 0;

	return {
		at: at as Readonly<Point>,
		velocity: velocity as Readonly<Point>,
		get moving() {
			return spot !== null || Math.hypot(velocity.x, velocity.y) > 4;
		},
		/** The pointer went away: next time he starts beside it. */
		leave() {
			placed = false;
		},
		step(input: {
			pointer: Point;
			leash: Leash;
			view: View;
			dt: number;
			/** What the pointer is on. */
			target?: Box;
			crowd?: Crowd;
			/** The target is new: he looks whether he stands on it. */
			settle?: boolean;
			/** Now and then: he looks whether something opened underneath him. */
			check?: boolean;
			/** Stay put, for example while he is dizzy. */
			stay?: boolean;
		}) {
			const { pointer, view, target, crowd, dt } = input;
			const { near, rest: distances, far } = LEASH[input.leash];
			const small = target && target.width * target.height < SMALL_AREA;
			const avoid = small || input.leash === "field" ? target : undefined;
			const choose = (from: Point) => {
				const found = park({ from, pointer, distances, view, avoid, crowd });
				covered = crowd ? load(found, crowd) : 0;
				return { ...found };
			};
			if (!placed) {
				placed = true;
				spot = null;
				Object.assign(at, choose(pointer));
				velocity.x = velocity.y = 0;
				return;
			}
			const place = spot ?? at;
			const distance = Math.hypot(place.x - pointer.x, place.y - pointer.y);
			const blocks = input.settle && avoid && overlap(place, avoid) > HALF.x * HALF.y;
			const crowded = input.check && crowd && load(place, crowd) > covered + CROWDED;
			if (input.stay && distance < 260) spot = null;
			else if (blocks || crowded || distance > far || distance < near) spot = choose(at);

			// Critically damped: he sets off softly and stops without a wobble, at any frame rate.
			const goal = spot ?? { ...at };
			const decay = Math.exp(-STIFFNESS * dt);
			for (const axis of ["x", "y"] as const) {
				const gap = at[axis] - goal[axis];
				const pull = (velocity[axis] + STIFFNESS * gap) * dt;
				velocity[axis] = (velocity[axis] - STIFFNESS * pull) * decay;
				at[axis] = goal[axis] + (gap + pull) * decay;
			}
			if (
				spot &&
				Math.hypot(at.x - goal.x, at.y - goal.y) < 1 &&
				Math.hypot(velocity.x, velocity.y) < 12
			)
				spot = null;
		},
	};
}
