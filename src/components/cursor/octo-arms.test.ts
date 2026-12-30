import { TorusKnotGeometry, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { CursorIK } from "./octo/ik";
import { type Pose, poseAt } from "./octo/motion";
import { createCamera } from "./octo-camera";
import { computeNormals } from "./octo-normals";

const tip = (pose: Pose, arm: number) =>
	pose.arms[arm][5].clone().applyQuaternion(pose.rotation).add(pose.center);

// The solver's own two tests, from the archive it was copied from.
describe("Delta's arm solver", () => {
	it("picks a front arm, tracks the target exactly, then takes the arm back", () => {
		const camera = createCamera();
		const arms = new CursorIK();
		const first = poseAt(0, 4, Math.PI / 4);
		arms.pointer = tip(first, 3).add(new Vector3(0.25, 0.5, 0.12));
		arms.apply(first, camera, 1 / 60);
		expect(arms.arm).toBe(3);
		arms.locked = true;
		arms.pointer = new Vector3(-1.2, 2, 1.7);
		for (let i = 0; i < 90; i++) {
			const pose = poseAt(1, (i % 16) + 1, Math.PI / 4);
			arms.apply(pose, camera, 1 / 60);
			if (i > 50) expect(tip(pose, 3).distanceTo(arms.pointer)).toBeLessThan(1e-4);
		}
		arms.pointer = null;
		arms.locked = false;
		for (let i = 0; i < 90; i++) arms.apply(poseAt(0, 4), camera, 1 / 60);
		expect(arms.settling).toBe(false);
		const rest = poseAt(0, 4);
		arms.apply(rest, camera, 1 / 60);
		expect(rest.arms).toEqual(poseAt(0, 4).arms);
	});

	it("moves two arms at once, each to its own point", () => {
		const arms = new CursorIK();
		arms.dispatch = true;
		arms.targets = [new Vector3(-2, 1, 2), new Vector3(2, 1, 2)];
		let pose = poseAt(0, 1);
		for (let i = 0; i < 70; i++) {
			pose = poseAt(0, 1);
			arms.apply(pose, createCamera(), 1 / 60);
		}
		expect(tip(pose, 0).distanceTo(new Vector3(-2, 1, 2))).toBeLessThan(1e-3);
		expect(tip(pose, 1).distanceTo(new Vector3(2, 1, 2))).toBeLessThan(1e-3);
	});
});

describe("Delta's skin", () => {
	it("is lit exactly as three would light it", () => {
		const shape = new TorusKnotGeometry(1, 0.3, 40, 8);
		const ours = shape.clone();
		shape.computeVertexNormals();
		computeNormals(ours);
		const [expected, actual] = [shape, ours].map((g) => [...g.getAttribute("normal").array]);
		const furthest = Math.max(...expected.map((value, i) => Math.abs(value - actual[i])));
		expect(furthest).toBeLessThan(1e-5);
	});
});
