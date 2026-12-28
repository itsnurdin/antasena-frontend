import type { Quaternion, Vector3 } from "three";

export interface Pose {
	center: Vector3;
	rotation: Quaternion;
	tilt: Quaternion;
	/** Eight arms of six joints, in collar space. */
	arms: Vector3[][];
	/** Scale, face and effect amounts (`sx`, `blink`, `sleep`, ...). */
	[amount: string]: number | Vector3 | Quaternion | Vector3[][];
}
export const MAX_REACH: number;
export const clips: { name: string; frames: number; loop: boolean }[];
/** `frame` counts from 1. */
export function poseAt(index: number, frame: number, heading?: number, reverse?: boolean): Pose;
