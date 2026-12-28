/**
 * Lil Nurdin display preferences. Only these harmless UI choices are ever written to
 * `localStorage`; storage may be empty, malformed or blocked and every access is guarded.
 */
export const PREFERENCES_KEY = "antasena:lil-nurdin:preferences:v1";

export const PET_SIZES = ["small", "medium", "large"] as const;
export type PetSize = (typeof PET_SIZES)[number];
export const SIZE_SCALE: Record<PetSize, number> = { small: 0.75, medium: 1, large: 1.25 };

export type Position = { right: number; bottom: number };
export type Preferences = Position & {
	visible: boolean;
	paused: boolean;
	size: PetSize;
	/** No unsolicited reactions: hover, idle variations and mouse following are off. */
	quiet: boolean;
	/** Manual reduced motion, applied in addition to the system preference. */
	reduceMotion: boolean;
};

/** Left of the section strip at the right edge of a record, whose buttons he would cover. */
export const DEFAULT_POSITION: Position = { right: 130, bottom: 20 };
export const DEFAULT_PREFERENCES: Preferences = {
	visible: true,
	paused: false,
	...DEFAULT_POSITION,
	size: "small",
	quiet: false,
	reduceMotion: false,
};

/** Keep the whole pet (sprite plus its label row) on screen for the given size scale. */
export function clampPosition(position: Position, scale = 1): Position {
	// The label row is at least as wide as the medium sprite.
	const width = Math.max(120, Math.round(120 * scale)) + 16;
	const height = Math.round(130 * scale) + 50;
	return {
		right: Math.max(8, Math.min(position.right, Math.max(8, window.innerWidth - width))),
		bottom: Math.max(8, Math.min(position.bottom, Math.max(8, window.innerHeight - height))),
	};
}

function finite(value: unknown, fallback: number) {
	return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
function flag(value: unknown, fallback: boolean) {
	return typeof value === "boolean" ? value : fallback;
}

export function loadPreferences(): Preferences {
	let saved: Record<string, unknown> | null = null;
	try {
		const parsed: unknown = JSON.parse(localStorage.getItem(PREFERENCES_KEY) || "null");
		if (parsed && typeof parsed === "object" && !Array.isArray(parsed))
			saved = parsed as Record<string, unknown>;
	} catch {
		/* Blocked or malformed storage falls back to defaults. */
	}
	const size = PET_SIZES.includes(saved?.size as PetSize)
		? (saved?.size as PetSize)
		: DEFAULT_PREFERENCES.size;
	return {
		// On narrow screens the companion starts hidden so it does not sit over page content;
		// the header toggle still shows it, and a saved choice always wins.
		visible: flag(saved?.visible, window.innerWidth >= 640),
		paused: flag(saved?.paused, false),
		...clampPosition(
			{
				right: finite(saved?.right, DEFAULT_POSITION.right),
				bottom: finite(saved?.bottom, DEFAULT_POSITION.bottom),
			},
			SIZE_SCALE[size],
		),
		size,
		quiet: flag(saved?.quiet, false),
		reduceMotion: flag(saved?.reduceMotion, false),
	};
}

export function savePreferences(preferences: Preferences) {
	try {
		const { visible, paused, right, bottom, size, quiet, reduceMotion } = preferences;
		localStorage.setItem(
			PREFERENCES_KEY,
			JSON.stringify({ visible, paused, right, bottom, size, quiet, reduceMotion }),
		);
	} catch {
		/* Preference storage is optional. */
	}
}
