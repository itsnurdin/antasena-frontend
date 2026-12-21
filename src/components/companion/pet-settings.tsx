"use client";

import { useEffect, useId, useRef } from "react";
import { PET_SIZES, type PetSize, type Preferences } from "./pet-preferences";

const SIZE_LABEL: Record<PetSize, string> = { small: "Small", medium: "Medium", large: "Large" };

/**
 * Non-modal settings popover built from native form controls, so Tab, Space and arrow keys
 * work as screen-reader users expect. Escape or focus leaving the popover closes it.
 */
export function PetSettings({
	id,
	preferences,
	systemReducedMotion,
	update,
	resetPosition,
	hide,
	close,
	placement,
}: {
	id: string;
	preferences: Preferences;
	systemReducedMotion: boolean;
	update: (change: Partial<Preferences>) => void;
	resetPosition: () => void;
	hide: () => void;
	close: (returnFocus: boolean) => void;
	placement: { horizontal: "left" | "right"; vertical: "above" | "below" };
}) {
	const heading = useId();
	const hint = useId();
	const root = useRef<HTMLElement>(null);
	useEffect(() => {
		root.current?.querySelector<HTMLInputElement>("input:checked")?.focus();
	}, []);
	return (
		<section
			ref={root}
			id={id}
			role="dialog"
			aria-modal="false"
			aria-labelledby={heading}
			onKeyDown={(event) => {
				if (event.key === "Escape") {
					event.stopPropagation();
					close(true);
				}
			}}
			onBlur={(event) => {
				const next = event.relatedTarget as Node | null;
				if (
					next &&
					!root.current?.contains(next) &&
					!(next instanceof HTMLElement && next.dataset.petSettingsToggle)
				)
					close(false);
			}}
			className={`absolute z-50 max-h-[min(420px,calc(100dvh-1rem))] w-[min(240px,calc(100vw-1rem))] space-y-3 overflow-y-auto rounded-xl border border-line bg-bg p-3 text-left text-xs text-ink shadow-2xl ${
				placement.horizontal === "right" ? "right-0" : "left-0"
			} ${placement.vertical === "above" ? "bottom-full mb-2" : "top-full mt-2"}`}
		>
			<h2 id={heading} className="text-sm font-semibold">
				Lil Nurdin settings
			</h2>
			<fieldset className="space-y-1">
				<legend className="font-medium">Size</legend>
				<div className="flex flex-wrap gap-3">
					{PET_SIZES.map((size) => (
						<label key={size} className="flex items-center gap-1">
							<input
								type="radio"
								name={`${id}-size`}
								value={size}
								checked={preferences.size === size}
								onChange={() => update({ size })}
							/>
							{SIZE_LABEL[size]}
						</label>
					))}
				</div>
			</fieldset>
			<label className="flex items-start gap-2">
				<input
					type="checkbox"
					className="mt-0.5"
					checked={preferences.quiet}
					onChange={(event) => update({ quiet: event.target.checked })}
				/>
				<span>
					<span className="block font-medium">Quiet mode</span>
					<span className="text-muted">
						No hover, idle or mouse-following reactions. He still responds when you
						click, drag or move him.
					</span>
				</span>
			</label>
			<label className="flex items-start gap-2">
				<input
					type="checkbox"
					className="mt-0.5"
					checked={preferences.reduceMotion || systemReducedMotion}
					disabled={systemReducedMotion}
					onChange={(event) => update({ reduceMotion: event.target.checked })}
				/>
				<span>
					<span className="block font-medium">Reduce motion</span>
					<span className="text-muted">
						{systemReducedMotion
							? "On because your system asks for reduced motion."
							: "Show still poses only."}
					</span>
				</span>
			</label>
			<label className="flex items-start gap-2">
				<input
					type="checkbox"
					className="mt-0.5"
					checked={preferences.paused}
					onChange={(event) => update({ paused: event.target.checked })}
				/>
				<span className="font-medium">Pause animations</span>
			</label>
			<div className="flex flex-wrap gap-2 border-t border-line pt-3">
				<button
					type="button"
					onClick={resetPosition}
					className="rounded-md border border-line px-2 py-1"
				>
					Reset position
				</button>
				<button
					type="button"
					onClick={hide}
					aria-describedby={hint}
					className="rounded-md border border-line px-2 py-1"
				>
					Hide pet
				</button>
			</div>
			<p id={hint} className="text-muted">
				Bring him back with the Lil Nurdin button in the header.
			</p>
		</section>
	);
}
