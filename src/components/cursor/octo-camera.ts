import { OrthographicCamera, Vector3 } from "three";
import type { Point } from "./octo-body";

/** CSS pixels for one scene unit. He is about five units from arm to arm. */
export const SCALE = 24;
/** Side of the square canvas in CSS pixels: he stands in the middle, with room for his longest reach. */
export const CANVAS_SIZE = 400;
/** The furthest an arm goes from his middle, in CSS pixels. */
export const MAX_ARM = 185;

const VIEW = CANVAS_SIZE / SCALE;
const CENTRE_Y = 0.95;
const ELEVATION = (23 * Math.PI) / 180;

export function createCamera(): OrthographicCamera {
	const half = VIEW / 2;
	const camera = new OrthographicCamera(-half, half, half, -half, 0.05, 90);
	camera.position.set(0, CENTRE_Y + 18 * Math.sin(ELEVATION), 18 * Math.cos(ELEVATION));
	camera.lookAt(0, CENTRE_Y, 0);
	camera.updateMatrixWorld();
	return camera;
}

/**
 * The point an arm has to touch to be seen exactly `offset` CSS pixels from his middle. It lies in
 * front of him, and never below the floor he stands on. Same planes as the studio's own pointer.
 */
export function gripPoint(offset: Point, camera: OrthographicCamera): Vector3 {
	const half = CANVAS_SIZE / 2;
	const point = new Vector3(offset.x / half, -offset.y / half, 0).unproject(camera);
	const axis = camera.getWorldDirection(new Vector3());
	const plane = new Vector3(0, 0.55, 0).addScaledVector(axis, -1.38);
	point.addScaledVector(axis, plane.sub(point).dot(axis));
	if (point.y < 0.1) point.addScaledVector(axis, (0.1 - point.y) / axis.y);
	return point;
}
