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
import { clips, type Pose, poseAt } from "./octo/motion";
import { createRig } from "./octo/rig";
import type { Shot } from "./octo-brain";
import { createCamera } from "./octo-camera";

/** CSS pixels. The body fills about a quarter of it; the rest is room for arms and effects. */
export const CANVAS_SIZE = 120;
/** Twice the size even on ordinary screens: at this scale the face needs it, and it is a small canvas. */
const PIXEL_RATIO = 2;
/** Share of the way to the new clip in its first poses, so changing clips does not snap. */
const BLEND = [0.45, 0.7];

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

export interface OctoScene {
	draw(shot: Shot): void;
	dispose(): void;
}

/** Throws when the browser has no hardware WebGL 2. `onLost` runs if the graphics context goes away later. */
export async function createOctoScene(
	canvas: HTMLCanvasElement,
	onLost: () => void,
): Promise<OctoScene> {
	const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
	if (isSoftware(renderer)) {
		renderer.dispose();
		renderer.forceContextLoss();
		throw new Error("Octo needs hardware WebGL");
	}
	renderer.setPixelRatio(PIXEL_RATIO);
	renderer.setSize(CANVAS_SIZE, CANVAS_SIZE, false);
	const scene = new Scene();
	const environment = addLights(renderer, scene);
	const camera = createCamera();
	const rig = createRig();
	const effects = createEffects();
	scene.add(rig.group, effects.group);
	canvas.addEventListener("webglcontextlost", onLost);

	let shown: Pose | null = null;
	let clip = -1;
	let sinceChange = 0;

	function dispose() {
		canvas.removeEventListener("webglcontextlost", onLost);
		disposeTree(scene);
		environment.dispose();
		renderer.dispose();
		renderer.forceContextLoss();
	}

	try {
		// Also compiles what is hidden now, so the first yawn or Z does not stall the page.
		await renderer.compileAsync(scene, camera);
	} catch (error) {
		dispose();
		throw error;
	}

	return {
		draw(shot) {
			sinceChange = shot.clip === clip ? sinceChange + 1 : 0;
			clip = shot.clip;
			const next = poseAt(shot.clip, shot.frame, shot.heading, shot.reverse);
			shown =
				shown && sinceChange < BLEND.length ? blend(shown, next, BLEND[sinceChange]) : next;
			rig.update(shown, false, false);
			const { frames } = clips[shot.clip];
			effects.update(shown, shot.clip, ((shot.frame - 1) % frames) / frames, camera);
			renderer.render(scene, camera);
		},
		dispose,
	};
}
