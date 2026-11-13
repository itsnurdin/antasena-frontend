export type PetPosition = { right: number; bottom: number };
export const PET_WIDTH = 120;
export const PET_HEIGHT = 160;
export const PET_MARGIN = 8;

export function boundPosition(position: PetPosition, width: number, height: number): PetPosition {
	return {
		right: Math.max(
			PET_MARGIN,
			Math.min(position.right, Math.max(PET_MARGIN, width - PET_WIDTH - PET_MARGIN)),
		),
		bottom: Math.max(
			PET_MARGIN,
			Math.min(position.bottom, Math.max(PET_MARGIN, height - PET_HEIGHT - PET_MARGIN)),
		),
	};
}

/** One short horizontal run. Increasing the right offset means running to the left. */
export function planRun(position: PetPosition, width: number, random = Math.random) {
	const maximum = Math.max(PET_MARGIN, width - PET_WIDTH - PET_MARGIN);
	const right = Math.max(PET_MARGIN, Math.min(position.right, maximum));
	let direction = random() < 0.5 ? 1 : -1;
	if ((direction === 1 ? maximum - right : right - PET_MARGIN) < 48) direction *= -1;
	const available = direction === 1 ? maximum - right : right - PET_MARGIN;
	const distance = Math.min(available, 140 + random() * 100);
	return {
		position: { ...position, right: right + direction * distance },
		mood: direction === 1 ? ("run-left" as const) : ("run-right" as const),
		duration: Math.round((distance / 95) * 1000),
	};
}
