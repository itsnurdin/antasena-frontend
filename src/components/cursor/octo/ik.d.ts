import type { Camera, Vector3 } from "three";
import type { Pose } from "./motion";

export interface Limb {
	active: boolean;
	/** 0 is the clip's own arm, 1 is on the target. Springs a little past both. */
	weight: number;
	speed: number;
	/** World space. */
	goal: Vector3;
	velocity: Vector3;
}

export class CursorIK {
	limbs: Limb[];
	/** One world point for each arm, used while `dispatch` is on. */
	targets: (Vector3 | undefined)[];
	dispatch: boolean;
	/** Keep the arm that has the target, instead of the nearest one. */
	locked: boolean;
	pointer: Vector3 | null;
	arm: number;
	get settling(): boolean;
	/** Bends the arms of `pose` in place. Seconds. */
	apply(pose: Pose, camera: Camera, dt: number): void;
}
