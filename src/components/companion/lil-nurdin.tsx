"use client";

import { Pause, Play, X } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { boundPosition, type PetPosition, planRun } from "./pet-motion";
import { PetSprite, useStillPet } from "./pet-sprite";

const PREF = "antasena:lil-nurdin:preferences:v1";
type Preferences = PetPosition & { visible: boolean; paused: boolean };
const INITIAL: Preferences = { visible: true, paused: false, right: 20, bottom: 20 };
export function clampPosition(position: PetPosition) {
	return boundPosition(position, window.innerWidth, window.innerHeight);
}
function loadPreferences(): Preferences {
	try {
		const saved = JSON.parse(
			localStorage.getItem(PREF) || "null",
		) as Partial<Preferences> | null;
		return {
			visible: typeof saved?.visible === "boolean" ? saved.visible : true,
			paused: typeof saved?.paused === "boolean" ? saved.paused : false,
			...clampPosition({
				right:
					typeof saved?.right === "number" && Number.isFinite(saved.right)
						? saved.right
						: 20,
				bottom:
					typeof saved?.bottom === "number" && Number.isFinite(saved.bottom)
						? saved.bottom
						: 20,
			}),
		};
	} catch {
		return { ...INITIAL, ...clampPosition(INITIAL) };
	}
}

/** Decorative, local-only hover pet. No model, session lookup, page reads or platform actions. */
export function LilNurdinCompanion() {
	const [preferences, setPreferences] = useState<Preferences | null>(null);
	const [position, setPosition] = useState<PetPosition>(INITIAL);
	const currentPosition = useRef<PetPosition>(INITIAL);
	const [trip, setTrip] = useState<ReturnType<typeof planRun> | null>(null);
	const [hovered, setHovered] = useState(false);
	const [keyboardFocus, setKeyboardFocus] = useState(false);
	const [dragging, setDragging] = useState(false);
	const [happy, setHappy] = useState(false);
	const [width, setWidth] = useState(0);
	const [height, setHeight] = useState(0);
	const still = useStillPet(preferences?.paused ?? false);
	const container = useRef<HTMLDivElement>(null);
	const toggle = useRef<HTMLButtonElement>(null);
	const drag = useRef<{
		id: number;
		x: number;
		y: number;
		position: PetPosition;
		moved: boolean;
	} | null>(null);
	const suppressClick = useRef(false);
	const tooltip = useId();
	const move = useCallback((target: PetPosition) => {
		const next = clampPosition(target);
		currentPosition.current = next;
		setPosition(next);
		return next;
	}, []);
	const freeze = useCallback(() => {
		// Read the interpolated CSS position, not the destination, when interrupting a run.
		const rect = container.current?.getBoundingClientRect();
		const current = rect?.width
			? { right: window.innerWidth - rect.right, bottom: window.innerHeight - rect.bottom }
			: currentPosition.current;
		const next = move(current);
		setTrip(null);
		return next;
	}, [move]);
	const place = (target: PetPosition) => {
		setTrip(null);
		const next = move(target);
		setPreferences((old) => (old ? { ...old, ...next } : old));
	};
	useEffect(() => {
		const initial = loadPreferences();
		setPreferences(initial);
		move(initial);
		setWidth(window.innerWidth);
		setHeight(window.innerHeight);
	}, [move]);
	useEffect(() => {
		if (!preferences) return;
		try {
			localStorage.setItem(PREF, JSON.stringify(preferences));
		} catch {
			/* Optional preferences. */
		}
	}, [preferences]);
	useEffect(() => {
		const resize = () => {
			freeze();
			setWidth(window.innerWidth);
			setHeight(window.innerHeight);
			setPreferences((old) => (old ? { ...old, ...clampPosition(old) } : old));
		};
		window.addEventListener("resize", resize);
		return () => window.removeEventListener("resize", resize);
	}, [freeze]);
	useEffect(() => {
		if (still || hovered || keyboardFocus || dragging || happy) freeze();
	}, [still, hovered, keyboardFocus, dragging, happy, freeze]);
	useEffect(() => {
		if (!happy) return;
		const timer = window.setTimeout(() => setHappy(false), 1400);
		return () => window.clearTimeout(timer);
	}, [happy]);

	const roaming = Boolean(
		preferences?.visible && !still && !hovered && !keyboardFocus && !dragging && !happy,
	);
	useEffect(() => {
		if (!roaming) return;
		let timer: number;
		const rest = () => {
			setTrip(null);
			timer = window.setTimeout(run, 2600);
		};
		const run = () => {
			const next = planRun(currentPosition.current, width);
			if (next.duration < 100) {
				rest();
				return;
			}
			setTrip(next);
			move(next.position);
			timer = window.setTimeout(rest, next.duration);
		};
		rest();
		return () => window.clearTimeout(timer);
	}, [roaming, width, move]);

	const hide = () => {
		freeze();
		setHappy(false);
		setHovered(false);
		setKeyboardFocus(false);
		setPreferences((old) => ({ ...(old || INITIAL), visible: false }));
		toggle.current?.focus();
	};
	const mood = happy ? "happy" : hovered || keyboardFocus ? "wave" : trip?.mood || "idle";
	return (
		<>
			<button
				ref={toggle}
				type="button"
				title="Show or hide Lil Nurdin"
				aria-label={preferences?.visible ? "Hide Lil Nurdin" : "Show Lil Nurdin"}
				aria-pressed={preferences?.visible ?? false}
				onClick={() => {
					if (preferences?.visible) hide();
					else setPreferences((old) => ({ ...(old || INITIAL), visible: true }));
				}}
				className="shrink-0 rounded-md border border-line bg-surface px-2 py-1 text-xs"
			>
				Lil Nurdin
			</button>
			{preferences?.visible && (
				<div
					ref={container}
					data-testid="hover-pet"
					data-motion={trip?.mood || "idle"}
					className="pointer-events-none fixed bottom-0 right-0 z-40 flex w-[120px] select-none flex-col items-center text-ink"
					style={{
						transform: `translate3d(${-position.right}px, ${-position.bottom}px, 0)`,
						transition: trip ? `transform ${trip.duration}ms linear` : "none",
						willChange: trip ? "transform" : undefined,
					}}
					onPointerEnter={(event) => {
						if (event.pointerType !== "touch") {
							freeze();
							setHovered(true);
						}
					}}
					onPointerLeave={() => setHovered(false)}
					onFocusCapture={(event) => {
						if ((event.target as HTMLElement).matches(":focus-visible")) {
							freeze();
							setKeyboardFocus(true);
						}
					}}
					onBlurCapture={(event) => {
						if (!event.currentTarget.contains(event.relatedTarget))
							setKeyboardFocus(false);
					}}
				>
					{(hovered || keyboardFocus || happy) && (
						<span
							id={tooltip}
							role="tooltip"
							aria-live={happy ? "polite" : undefined}
							className={`pointer-events-none absolute w-[120px] rounded-lg border border-line bg-bg px-2 py-1 text-center text-[11px] shadow-sm ${position.bottom > height - 210 ? "top-full mt-1" : "bottom-full mb-1"}`}
						>
							{happy ? "Happy to see you!" : "Hi! You can drag me."}
						</span>
					)}
					<button
						type="button"
						aria-label="Pet Lil Nurdin. Drag to move, or use arrow keys."
						aria-describedby={hovered || keyboardFocus || happy ? tooltip : undefined}
						className="pointer-events-auto touch-none rounded-xl outline-offset-2 drop-shadow-lg focus-visible:outline-2 focus-visible:outline-accent"
						onClick={(event) => {
							if (suppressClick.current && event.detail !== 0) {
								suppressClick.current = false;
								return;
							}
							suppressClick.current = false;
							freeze();
							setHappy(true);
						}}
						onPointerDown={(event) => {
							if (event.button !== 0 || drag.current) return;
							suppressClick.current = false;
							const current = freeze();
							drag.current = {
								id: event.pointerId,
								x: event.clientX,
								y: event.clientY,
								position: current,
								moved: false,
							};
							setDragging(true);
							event.currentTarget.setPointerCapture(event.pointerId);
						}}
						onPointerMove={(event) => {
							const current = drag.current;
							if (!current || event.pointerId !== current.id) return;
							if (
								Math.hypot(event.clientX - current.x, event.clientY - current.y) > 6
							)
								current.moved = true;
							if (current.moved)
								move({
									right: current.position.right - (event.clientX - current.x),
									bottom: current.position.bottom - (event.clientY - current.y),
								});
						}}
						onPointerUp={(event) => {
							if (drag.current?.id !== event.pointerId) return;
							suppressClick.current = drag.current.moved;
							drag.current = null;
							setDragging(false);
							place(currentPosition.current);
							if (event.currentTarget.hasPointerCapture(event.pointerId))
								event.currentTarget.releasePointerCapture(event.pointerId);
						}}
						onPointerCancel={() => {
							drag.current = null;
							suppressClick.current = true;
							setDragging(false);
							place(freeze());
						}}
						onLostPointerCapture={() => {
							if (drag.current) {
								drag.current = null;
								setDragging(false);
								place(freeze());
							}
						}}
						onKeyDown={(event) => {
							const delta: Record<string, PetPosition> = {
								ArrowLeft: { right: 16, bottom: 0 },
								ArrowRight: { right: -16, bottom: 0 },
								ArrowUp: { right: 0, bottom: 16 },
								ArrowDown: { right: 0, bottom: -16 },
							};
							if (event.key === "Home" || delta[event.key]) {
								event.preventDefault();
								setKeyboardFocus(true);
								const current = freeze();
								const step = delta[event.key];
								place(
									event.key === "Home"
										? INITIAL
										: {
												right: current.right + step.right,
												bottom: current.bottom + step.bottom,
											},
								);
							}
						}}
					>
						<PetSprite mood={mood} paused={still || dragging} />
					</button>
					<div className="pointer-events-auto flex items-center rounded-full border border-line bg-bg/95 pl-2 pr-0.5 text-[10px] shadow-sm">
						<span className="whitespace-nowrap">Lil Nurdin</span>
						<button
							type="button"
							aria-label={
								preferences.paused
									? "Resume Lil Nurdin animation"
									: "Pause Lil Nurdin animation"
							}
							title={preferences.paused ? "Resume roaming" : "Pause roaming"}
							className="flex size-6 items-center justify-center rounded-full hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
							onClick={() => {
								freeze();
								setPreferences((old) =>
									old ? { ...old, paused: !old.paused } : old,
								);
							}}
						>
							{preferences.paused ? (
								<Play size={11} aria-hidden="true" />
							) : (
								<Pause size={11} aria-hidden="true" />
							)}
						</button>
						<button
							type="button"
							aria-label="Hide pet"
							title="Hide Lil Nurdin"
							className="flex size-6 items-center justify-center rounded-full hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
							onClick={hide}
						>
							<X size={11} aria-hidden="true" />
						</button>
					</div>
				</div>
			)}
		</>
	);
}
