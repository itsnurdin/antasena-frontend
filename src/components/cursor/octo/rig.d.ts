import type { Group } from "three";
import type { Pose } from "./motion";

export function createRig(fast?: boolean): {
	group: Group;
	update(pose: Pose, mint: boolean, xray: boolean): number[];
};
