"use client";

import { octoCursor, useOctoFailed, useReducedMotion } from "./octo-preference";

/** The switch for Octo in Settings. */
export function CursorSetting() {
	const enabled = octoCursor.use();
	const still = useReducedMotion();
	const failed = useOctoFailed();
	return (
		<section className="card p-5 text-sm">
			<h2 className="mb-2">Pointer</h2>
			<label className="flex items-start gap-2">
				<input
					type="checkbox"
					className="mt-1"
					checked={enabled}
					onChange={(event) => octoCursor.set(event.target.checked)}
					aria-describedby="octo-cursor-hint"
				/>
				<span>Use Octo, an animated octopus, as the mouse pointer</span>
			</label>
			<p id="octo-cursor-hint" className="mt-1 pl-6 text-muted">
				He crawls, clicks and naps along with your mouse. Off by default, and saved in this
				browser only.
			</p>
			<output className="block pl-6 text-muted">
				{enabled && still
					? "Your system asks for reduced motion, so the normal pointer stays."
					: enabled && failed
						? "Octo could not start in this browser, so the normal pointer stays. He needs hardware-accelerated graphics (WebGL 2)."
						: null}
			</output>
		</section>
	);
}
