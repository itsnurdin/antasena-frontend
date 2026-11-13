"use client";

import { useEffect, useState } from "react";

export type PetMood =
	| "idle"
	| "wave"
	| "thinking"
	| "typing"
	| "happy"
	| "sad"
	| "run-left"
	| "run-right";

// The supplied v2 atlas: 8 x 11, 192 x 208 source pixels. Blank cells are never played.
const POSES: Record<PetMood, { row: number; frames: number; patch: (number[] | null)[] }> = {
	idle: { row: 0, frames: 7, patch: [[118, 110]] },
	"run-right": {
		row: 1,
		frames: 8,
		patch: [
			[108, 113],
			[108, 117],
			[108, 113],
			[109, 112],
			[108, 115],
			[109, 114],
			[109, 112],
			[108, 114],
		],
	},
	"run-left": {
		row: 2,
		frames: 8,
		patch: [
			[56, 112],
			[55, 117],
			[56, 115],
			[55, 112],
			[55, 115],
			[55, 115],
			[55, 112],
			[55, 114],
		],
	},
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
};

/** Shared by the travelling pet and frame player so both obey the same motion preferences. */
export function useStillPet(paused: boolean) {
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
	return still;
}

/** Exact original pixels + the exact supplied DCI artwork, positioned on the visible hoodie. */
export function PetSprite({ mood = "idle", paused = false }: { mood?: PetMood; paused?: boolean }) {
	const [frame, setFrame] = useState(0);
	const still = useStillPet(paused);
	const pose = POSES[mood];
	const running = mood === "run-left" || mood === "run-right";
	useEffect(() => {
		setFrame(0);
		if (still) return;
		const timer = window.setInterval(
			() => setFrame((value) => (value + 1) % pose.frames),
			running ? 95 : 180,
		);
		return () => window.clearInterval(timer);
	}, [pose, still, running]);
	const current = still ? 0 : frame % pose.frames;
	const patch = pose.patch[current % pose.patch.length];
	return (
		<span
			aria-hidden="true"
			data-testid="pet-sprite"
			data-frame={`${mood}:${current}`}
			className="pointer-events-none relative block shrink-0"
			style={{
				width: 120,
				height: 130,
				backgroundImage: 'url("/companions/lil-nurdin/spritesheet.webp")',
				backgroundSize: "960px 1430px",
				backgroundPosition: `${-current * 120}px ${-pose.row * 130}px`,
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
						transform: running ? "scaleX(0.7)" : undefined,
					}}
				/>
			)}
		</span>
	);
}
