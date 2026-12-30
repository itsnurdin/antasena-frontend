import { describe, expect, it } from "vitest";
import { clips, poseAt } from "./octo/motion";
import { CLIP } from "./octo-brain";
import { CANVAS_SIZE, createCamera, gripPoint, MAX_ARM } from "./octo-camera";

describe("Delta's view", () => {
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
		expect(furthest).toBeLessThan(0.5);
	});

	it("shows a gripped point exactly where the pointer is, never below his floor", () => {
		const camera = createCamera();
		for (let step = 0; step < 16; step++) {
			for (const distance of [0, 60, MAX_ARM]) {
				const angle = (step * Math.PI) / 8;
				const offset = {
					x: distance * Math.cos(angle),
					y: distance * Math.sin(angle),
				};
				const point = gripPoint(offset, camera);
				expect(point.y).toBeGreaterThan(0.099);
				const seen = point.project(camera);
				expect((seen.x * CANVAS_SIZE) / 2).toBeCloseTo(offset.x, 6);
				expect((-seen.y * CANVAS_SIZE) / 2).toBeCloseTo(offset.y, 6);
			}
		}
	});
});
