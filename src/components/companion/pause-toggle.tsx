/**
 * Pause/Play control for the Lil Nurdin panels. When motion is reduced (system setting or the
 * pet's own preference) the pet is already still, so a Pause/Play toggle would not change
 * anything visible: a short note is shown instead.
 */
export function PauseToggle({
	paused,
	motionReduced,
	togglePause,
}: {
	paused: boolean;
	motionReduced: boolean;
	togglePause: () => void;
}) {
	if (motionReduced) {
		return (
			<span
				className="rounded-md border border-line px-2 py-1 text-xs text-muted"
				title="Reduced motion is on, so Lil Nurdin stays still. Change it in the pet settings."
			>
				Motion reduced
			</span>
		);
	}
	return (
		<button
			type="button"
			onClick={togglePause}
			aria-label={
				paused ? "Resume all Lil Nurdin animations" : "Pause all Lil Nurdin animations"
			}
			className="rounded-md border border-line px-2 py-1 text-xs"
		>
			{paused ? "Play" : "Pause"}
		</button>
	);
}
