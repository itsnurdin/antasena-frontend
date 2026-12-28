import { describe, expect, it } from "vitest";
import { clips, poseAt } from "./octo/motion";
import { CLIP } from "./octo-brain";
import { createCamera } from "./octo-camera";

describe("Octo's view", () => {
	// Joints are the middle of an arm; the arm is about 0.1 thick at its tip.
	it.each(Object.entries(CLIP))("holds every pose of %s", (_name, clip) => {
		const camera = createCamera();
		let furthest = 0;
		for (let frame = 1; frame <= clips[clip].frames; frame++) {
			for (let step = 0; step < 8; step++) {
				const pose = poseAt(clip, frame, (step * Math.PI) / 4);
				for (const joint of pose.arms.flat()) {
					const point = joint
						.clone()
						.applyQuaternion(pose.rotation)
						.add(pose.center)
						.project(camera);
					furthest = Math.max(furthest, Math.abs(point.x), Math.abs(point.y));
				}
			}
		}
		expect(furthest).toBeLessThan(0.96);
	});
});
