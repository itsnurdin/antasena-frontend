"use client";

import { octoCursor, useOctoFailed, useReducedMotion } from "./octo-preference";

/** The switch for Octo in Settings. Unlike the sample settings beside it, this one works. */
export function CursorSetting() {
	const enabled = octoCursor.use();
	const still = useReducedMotion();
	const failed = useOctoFailed();
	return (
		<section className="panel">
			<header>
				<h3>Pointer</h3>
			</header>
			<div className="list">
				<div>
					<div className="grow">
						<b>Octo, an animated octopus, as the mouse pointer</b>
						<div id="octo-cursor-hint" className="muted">
							He crawls, clicks and naps along with your mouse. Saved in this browser
							only.
						</div>
						<output className="muted block">
							{enabled && still
								? "Your system asks for reduced motion, so the normal pointer stays."
								: enabled && failed
									? "Octo could not start in this browser, so the normal pointer stays. He needs hardware-accelerated graphics (WebGL 2)."
									: null}
						</output>
					</div>
					<button
						type="button"
						className="chip"
						aria-pressed={enabled}
						aria-label="Use Octo as the mouse pointer"
						aria-describedby="octo-cursor-hint"
						onClick={() => octoCursor.set(!enabled)}
					>
						{enabled ? "On" : "Off"}
					</button>
				</div>
			</div>
		</section>
	);
}
