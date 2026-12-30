"use client";

import { octoCursor, octoMint, useOctoFailed, useReducedMotion } from "./octo-preference";

/** The switch for Delta in Settings. Unlike the sample settings beside it, this one works. */
export function CursorSetting() {
	const enabled = octoCursor.use();
	const mint = octoMint.use();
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
						<b>Delta, an animated octopus, as the mouse pointer</b>
						<div id="octo-cursor-hint" className="muted">
							He stays close, reaches for what you point at, holds on when you drag,
							and naps when you are away. Saved in this browser only.
						</div>
						<output className="muted block">
							{enabled && still
								? "Your system asks for reduced motion, so the normal pointer stays."
								: enabled && failed
									? "Delta could not start in this browser, so the normal pointer stays. He needs hardware-accelerated graphics (WebGL 2)."
									: null}
						</output>
					</div>
					<button
						type="button"
						className="chip"
						aria-pressed={enabled}
						aria-label="Use Delta as the mouse pointer"
						aria-describedby="octo-cursor-hint"
						onClick={() => octoCursor.set(!enabled)}
					>
						{enabled ? "On" : "Off"}
					</button>
				</div>
				{enabled ? (
					<div>
						<div className="grow">
							<b>Mint green</b>
							<div className="muted">Otherwise he is coral.</div>
						</div>
						<button
							type="button"
							className="chip"
							aria-pressed={mint}
							aria-label="Mint green Delta"
							onClick={() => octoMint.set(!mint)}
						>
							{mint ? "On" : "Off"}
						</button>
					</div>
				) : null}
			</div>
		</section>
	);
}
