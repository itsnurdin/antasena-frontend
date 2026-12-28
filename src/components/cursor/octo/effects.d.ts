import type { Camera, Group } from "three";
import type { Pose } from "./motion";

export function createEffects(): {
	group: Group;
	/** `progress` is the position in the clip, 0 to 1. */
	update(pose: Pose, index: number, progress: number, camera: Camera): void;
};
