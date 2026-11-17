"use client";

import { useEffect, useState } from "react";

export type PetMood =
	| "idle"
	| "wave"
	| "thinking"
	| "typing"
	| "curious"
	| "happy"
	| "sad"
	| "running-left"
	| "running-right";

// The supplied v2 atlas: 8 x 11, 192 x 208 source pixels. Blank cells are never played.
type Pose = {
	row: number;
	frames: number;
	frameMs?: number;
	patch: (number[] | null)[];
	column?: number;
};
const POSES: Record<PetMood, Pose> = {
	idle: { row: 0, frames: 7, patch: [[118, 110]] },
	"running-right": { row: 1, frames: 8, frameMs: 100, patch: [[111, 113]] },
	"running-left": { row: 2, frames: 8, frameMs: 100, patch: [[62, 113]] },
	wave: {
		row: 3,
		frames: 4,
		patch: [
			[118, 110],
			[122, 110],
			[125, 120],
			[118, 110],
		],
	},
	happy: {
		row: 4,
		frames: 5,
		patch: [
			[118, 110],
			[118, 110],
			[118, 119],
			[118, 110],
			[118, 110],
		],
	},
	sad: {
		row: 5,
		frames: 8,
		patch: [[113, 115], [118, 115], null, null, null, [115, 114], [118, 114], [118, 114]],
	},
	thinking: {
		row: 6,
		frames: 6,
		patch: [
			[118, 110],
			[126, 113],
			[116, 114],
			[118, 113],
			[125, 117],
			[118, 110],
		],
	},
	typing: { row: 7, frames: 6, patch: [[116, 116]] },
	curious: {
		row: 8,
		frames: 6,
		patch: [[118, 110], [118, 110], null, [118, 110], [118, 110], [118, 110]],
	},
};
const LOOKS: Pose[] = Array.from({ length: 16 }, (_, direction) => ({
	row: 9 + Math.floor(direction / 8),
	column: direction % 8,
	frames: 1,
	patch: [[118, 110]],
}));

/** How long one full pass through a pose takes, for one-shot reactions. */
export function poseDuration(mood: PetMood) {
	const pose = POSES[mood];
	return pose.frames * (pose.frameMs ?? 180);
}

/** Exact original pixels + the exact supplied DCI artwork, positioned on the visible hoodie. */
export function PetSprite({
	mood = "idle",
	paused = false,
	lookDirection,
}: {
	mood?: PetMood;
	paused?: boolean;
	lookDirection?: number | null;
}) {
	const [frame, setFrame] = useState(0);
	const [still, setStill] = useState(true);
	useEffect(() => {
		const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
		const update = () => setStill(paused || motion.matches || document.hidden);
		update();
		motion.addEventListener("change", update);
		document.addEventListener("visibilitychange", update);
		return () => {
			motion.removeEventListener("change", update);
			document.removeEventListener("visibilitychange", update);
		};
	}, [paused]);
	const looking =
		!still &&
		mood === "idle" &&
		Number.isInteger(lookDirection) &&
		lookDirection != null &&
		lookDirection >= 0 &&
		lookDirection < 16;
	const pose = looking ? LOOKS[lookDirection] : POSES[mood];
	useEffect(() => {
		setFrame(0);
		if (still) return;
		const timer = window.setInterval(
			() => setFrame((value) => (value + 1) % pose.frames),
			pose.frameMs ?? 180,
		);
		return () => window.clearInterval(timer);
	}, [pose, still]);
	const current = still ? 0 : frame % pose.frames;
	const patch = pose.patch[current % pose.patch.length];
	return (
		<span
			aria-hidden="true"
			data-testid="pet-sprite"
			data-frame={looking ? `look:${lookDirection}` : `${mood}:${current}`}
			className="pointer-events-none relative block shrink-0"
			style={{
				width: 120,
				height: 130,
				backgroundImage: 'url("/companions/lil-nurdin/spritesheet.webp")',
				backgroundSize: "960px 1430px",
				backgroundPosition: `${-(pose.column ?? current) * 120}px ${-pose.row * 130}px`,
			}}
		>
			{patch && (
				<span
					data-testid="hoodie-patch"
					className="absolute rounded-[2px] bg-white shadow-[0_0_0_1px_#ffffff50]"
					style={{
						left: patch[0] * 0.625,
						top: patch[1] * 0.625,
						width: 12,
						height: 12,
						backgroundImage: 'url("/companions/lil-nurdin/dci-logo.png")',
						backgroundSize: "contain",
						backgroundRepeat: "no-repeat",
					}}
				/>
			)}
		</span>
	);
}
