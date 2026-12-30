import {
	Color,
	DirectionalLight,
	HemisphereLight,
	type Material,
	Mesh,
	MeshBasicMaterial,
	PlaneGeometry,
	PMREMGenerator,
	Quaternion,
	Scene,
	Sprite,
	Texture,
	Vector3,
	WebGLRenderer,
} from "three";
import { createEffects } from "./octo/effects";
import { CursorIK } from "./octo/ik";
import { clips, type Pose, poseAt } from "./octo/motion";
import { createRig } from "./octo/rig";
import type { Point } from "./octo-body";
import type { Shot } from "./octo-brain";
import { CANVAS_SIZE, createCamera, gripPoint } from "./octo-camera";
import { computeNormals } from "./octo-normals";
import { createShadow } from "./octo-shadow";

/** Twice the size even on ordinary screens: at this scale the face needs it, and it is a small canvas. */
const PIXEL_RATIO = 2;
/** Seconds from one clip to the next, so changing clips does not snap. */
const BLEND = 0.17;
/** From here on the arm counts as being there: it then follows the pointer without any delay. */
const ATTACHED = 0.9;
/** CSS pixels past his middle before the arm of the other side takes over. */
const CROSSED = 30;

/** The soft-box lighting of the Octo studio. */
function addLights(renderer: WebGLRenderer, scene: Scene) {
	const room = new Scene();
	room.background = new Color(0.115, 0.106, 0.124);
	const panels: [number, number, number, number, number, number, number][] = [
		[-4.6, 6.7, 2.7, 4.7, 3.2, 9, 0xfff3e9],
		[5.4, 3, 1, 2.5, 5.5, 2.9, 0xeef4ff],
		[-1, 4, -5, 7, 2, 3.1, 0xfff6f6],
		[-5, -1, -1, 3, 5, 1.35, 0xffddd5],
	];
	for (const [x, y, z, width, height, intensity, tint] of panels) {
		const panel = new Mesh(
			new PlaneGeometry(width, height),
			new MeshBasicMaterial({ color: new Color(tint).multiplyScalar(intensity) }),
		);
		panel.position.set(x, y, z);
		panel.lookAt(0, 0, 0);
		room.add(panel);
	}
	const pmrem = new PMREMGenerator(renderer);
	const environment = pmrem.fromScene(room, 0.012, 0.1, 50, { size: 128 });
	scene.environment = environment.texture;
	disposeTree(room);
	pmrem.dispose();

	const key = new DirectionalLight(0xfff5e8, 1.29);
	key.position.set(-6, 7, 4);
	const edge = new DirectionalLight(0xfffbff, 0.63);
	edge.position.set(4, 4, -5);
	const front = new DirectionalLight(0xfffbfa, 0.255);
	front.position.set(0.8, 0.75, 4);
	scene.add(new HemisphereLight(0xfffaff, 0xffdecd, 0.87), key, edge, front);
	return environment;
}

function disposeTree(root: Scene) {
	root.traverse((object) => {
		if (!(object instanceof Mesh || object instanceof Sprite)) return;
		object.geometry.dispose();
		for (const material of [object.material].flat() as Material[]) {
			const { map } = material as { map?: unknown };
			if (map instanceof Texture) map.dispose();
			material.dispose();
		}
	});
}

/** Move `shown` part of the way to `next`. */
function blend(shown: Pose, next: Pose, share: number): Pose {
	const mixed = { ...next };
	for (const [name, value] of Object.entries(next)) {
		const before = shown[name];
		if (typeof value === "number" && typeof before === "number")
			mixed[name] = before + (value - before) * share;
		else if (value instanceof Vector3 && before instanceof Vector3)
			mixed[name] = before.clone().lerp(value, share);
		else if (value instanceof Quaternion && before instanceof Quaternion)
			mixed[name] = before.clone().slerp(value, share);
	}
	mixed.arms = next.arms.map((arm, i) =>
		arm.map((joint, j) => shown.arms[i][j].clone().lerp(joint, share)),
	);
	return mixed;
}

/** Drawing in software would cost the page more than a pointer is worth. */
function isSoftware(renderer: WebGLRenderer): boolean {
	const gl = renderer.getContext();
	const info = gl.getExtension("WEBGL_debug_renderer_info");
	const device = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
	return /SwiftShader|llvmpipe|softpipe|software|Microsoft Basic Render/i.test(device);
}

export interface Drawing {
	shot: Shot;
	/** What an arm should touch, in CSS pixels from his middle, or null to take the arm back. */
	reach: Point | null;
	/** A button is down: the arm that is there stays there. */
	held: boolean;
	/** Something is being pulled along: a second arm helps. */
	dragging: boolean;
	mint: boolean;
	/** Seconds since the drawing before this one. */
	dt: number;
}

export interface OctoScene {
	/** `attached`: an arm is on the point. `settling`: an arm is still on its way there or back. */
	draw(drawing: Drawing): { attached: boolean; settling: boolean };
	dispose(): void;
}

/** Throws when the browser has no hardware WebGL 2. `onLost` runs if the graphics context goes away later. */
export async function createOctoScene(
	canvas: HTMLCanvasElement,
	onLost: () => void,
): Promise<OctoScene> {
	const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
	try {
		if (isSoftware(renderer)) throw new Error("Delta needs hardware WebGL");
		return await furnish(renderer, canvas, onLost);
	} catch (error) {
		renderer.dispose();
		renderer.forceContextLoss();
		throw error;
	}
}

async function furnish(
	renderer: WebGLRenderer,
	canvas: HTMLCanvasElement,
	onLost: () => void,
): Promise<OctoScene> {
	renderer.setPixelRatio(PIXEL_RATIO);
	renderer.setSize(CANVAS_SIZE, CANVAS_SIZE, false);
	const scene = new Scene();
	const environment = addLights(renderer, scene);
	const camera = createCamera();
	const rig = createRig();
	// Only his skin changes shape; everything else moves as a whole.
	rig.group.traverse((object) => {
		if (!(object instanceof Mesh) || !object.name.startsWith("Continuous vinyl")) return;
		const { geometry } = object;
		geometry.computeVertexNormals = () => computeNormals(geometry);
	});
	const effects = createEffects();
	scene.add(rig.group, effects.group);
	const shadow = createShadow();
	scene.add(shadow.plane);
	const arms = new CursorIK();
	let shown: Pose | null = null;
	let before: Pose | null = null;
	let clip = -1;
	let sinceChange = 0;
	let reached = false;

	/** The front arm that is closest once he faces the reader, which he does when he reaches. */
	function nearest(point: Vector3, shot: Shot): number {
		const pose = poseAt(shot.clip, shot.frame);
		const far = [0, 1, 2, 3].map((arm) =>
			pose.arms[arm][5].clone().add(pose.center).distanceToSquared(point),
		);
		return far.indexOf(Math.min(...far));
	}

	/** Bend the arms of a copy, so the next blend does not start from an arm that was stretched. */
	function reachFor(base: Pose, drawing: Drawing): Pose {
		const pose = { ...base, arms: base.arms.map((arm) => arm.map((joint) => joint.clone())) };
		const point = drawing.reach && gripPoint(drawing.reach, camera);
		const main = arms.limbs[arms.arm];
		if (!point) {
			arms.pointer = null;
			arms.dispatch = arms.locked = false;
		} else if (drawing.dragging && main?.active && reached) {
			// Two arms, each on its own side of the point.
			const other = arms.arm ^ 1;
			const aside = arms.arm % 2 ? -0.32 : 0.32;
			arms.targets = [];
			arms.targets[arms.arm] = point;
			arms.targets[other] = point.clone().add(new Vector3(aside, 0.1, 0));
			arms.dispatch = arms.locked = true;
		} else {
			const side = arms.arm % 2 ? 1 : -1;
			const crossed = !drawing.held && side * (drawing.reach?.x ?? 0) < -CROSSED;
			// The solver would change arms whenever another one swings a little closer.
			if (!reached || arms.arm < 0 || crossed) arms.arm = nearest(point, drawing.shot);
			arms.dispatch = false;
			arms.locked = true;
			arms.pointer = point;
		}
		if (point && main && main.weight > ATTACHED) {
			main.goal.copy(point);
			main.velocity.set(0, 0, 0);
		}
		reached = !!point;
		arms.apply(pose, camera, drawing.dt);
		return pose;
	}

	function dispose() {
		canvas.removeEventListener("webglcontextlost", onLost);
		disposeTree(scene);
		environment.dispose();
		renderer.dispose();
		renderer.forceContextLoss();
	}

	// Also compiles what is hidden now, so the first yawn or Z does not stall the page.
	await renderer.compileAsync(scene, camera);
	canvas.addEventListener("webglcontextlost", onLost);

	return {
		draw(drawing) {
			const { shot, dt, mint } = drawing;
			if (shot.clip === clip) sinceChange += dt;
			else {
				clip = shot.clip;
				before = shown;
				sinceChange = dt;
			}
			shown = poseAt(shot.clip, shot.frame, shot.heading, shot.reverse);
			if (before && sinceChange < BLEND) {
				const share = sinceChange / BLEND;
				shown = blend(before, shown, share * share * (3 - 2 * share));
			} else before = null;
			const pose = reachFor(shown, drawing);
			rig.update(pose, mint, false);
			shadow.update(pose);
			const { frames } = clips[shot.clip];
			effects.update(pose, shot.clip, ((shot.frame - 1) % frames) / frames, camera);
			renderer.render(scene, camera);
			const main = arms.limbs[arms.arm];
			return {
				attached: !!drawing.reach && !!main && main.weight > ATTACHED,
				settling: arms.limbs.some(
					(limb) => limb.active && (!drawing.reach || Math.abs(1 - limb.weight) > 0.004),
				),
			};
		},
		dispose,
	};
}
