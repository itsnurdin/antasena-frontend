import {
	CanvasTexture,
	LinearFilter,
	Mesh,
	MeshBasicMaterial,
	PlaneGeometry,
	Quaternion,
	Vector3,
} from "three";
import type { Pose } from "./octo/motion";

/** Scene units and pixels of the square patch of floor that can be shaded. */
const SIZE = 14;
const PIXELS = 192;

/** The soft shadow that puts him on the page: a blot under the body and one along each arm. */
export function createShadow() {
	const canvas = document.createElement("canvas");
	canvas.width = canvas.height = PIXELS;
	const context = canvas.getContext("2d");
	const blot = document.createElement("canvas");
	blot.width = blot.height = 64;
	const pen = blot.getContext("2d");
	if (!context || !pen) throw new Error("Delta needs a 2D canvas for his shadow");
	const fade = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
	for (const [stop, alpha] of [
		[0, 0.96],
		[0.2, 0.82],
		[0.46, 0.38],
		[0.72, 0.082],
		[1, 0],
	])
		fade.addColorStop(stop, `rgba(38, 30, 36, ${alpha})`);
	pen.fillStyle = fade;
	pen.fillRect(0, 0, 64, 64);

	const texture = new CanvasTexture(canvas);
	texture.generateMipmaps = false;
	texture.minFilter = LinearFilter;
	const plane = new Mesh(
		new PlaneGeometry(SIZE, SIZE).rotateX(-Math.PI / 2),
		new MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false }),
	);
	plane.position.y = 0.012;
	plane.renderOrder = -2;

	const point = new Vector3();
	const from = new Vector3();
	const turned = new Quaternion();

	function update(pose: Pose) {
		if (!context) return;
		context.setTransform(1, 0, 0, 1, 0, 0);
		context.clearRect(0, 0, PIXELS, PIXELS);
		context.translate(PIXELS / 2, PIXELS / 2);
		context.scale(PIXELS / SIZE, PIXELS / SIZE);
		const spot = (x: number, z: number, radius: number, alpha: number) => {
			if (alpha < 0.004) return;
			context.globalAlpha = Math.min(1, alpha);
			context.drawImage(blot, x - radius, z - radius, radius * 2, radius * 2);
		};
		const high = Math.max(0, pose.center.y - 0.41);
		spot(pose.center.x, pose.center.z, 1.08 + high * 0.4, 0.57 / (1 + high * 4));
		spot(pose.center.x, pose.center.z, 2.19, 0.18);
		turned.copy(pose.rotation);
		for (const arm of pose.arms) {
			for (let joint = 1; joint < arm.length; joint++) {
				// Closer together than the blots are wide, also along a stretched arm.
				const pieces = Math.min(8, Math.ceil(arm[joint].distanceTo(arm[joint - 1]) / 0.24));
				for (let piece = 1; piece <= pieces; piece++) {
					const along = (joint - 1 + piece / pieces) / 5;
					point.copy(from.copy(arm[joint - 1]).lerp(arm[joint], piece / pieces));
					point.applyQuaternion(turned).add(pose.center);
					const radius = 0.26 - 0.19 * along;
					const height = Math.max(0, point.y - radius);
					spot(
						point.x,
						point.z,
						radius * 1.9 + 0.08 + height * 0.45,
						0.2 / ((1 + 4 * height) * (1 + height)),
					);
				}
			}
		}
		texture.needsUpdate = true;
	}
	return { plane, update };
}
