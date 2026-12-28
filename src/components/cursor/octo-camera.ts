import { OrthographicCamera } from "three";

/** Side of the square view in scene units. One size for every clip, so Octo never changes scale. */
export const VIEW = 7;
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
