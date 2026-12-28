"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore } from "react";
import { ApiError } from "@/lib/api";
import type { Session } from "@/lib/operations-api";
import { onAsk } from "./ask-request";
import { AssistantPanel } from "./assistant-panel";
import { LocalHelpPanel } from "./local-help";
import {
	clampPosition,
	DEFAULT_POSITION,
	DEFAULT_PREFERENCES,
	loadPreferences,
	type Position,
	type Preferences,
	SIZE_SCALE,
	savePreferences,
} from "./pet-preferences";
import { PetSettings } from "./pet-settings";
import { type PetMood, PetSprite, poseDuration } from "./pet-sprite";
import { type PetWork, WorkBubble } from "./work-bubble";

export { clampPosition } from "./pet-preferences";

/** Unsolicited idle variation cadence and the cool-down between hover reactions. */
export const IDLE_REACTION_MS = 30_000;
export const HOVER_COOLDOWN_MS = 8_000;
const IDLE_REACTIONS: PetMood[] = ["happy", "thinking", "curious"];
const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";

function useSystemReducedMotion() {
	return useSyncExternalStore(
		(notify) => {
			const query = window.matchMedia?.(REDUCED_MOTION);
			query?.addEventListener?.("change", notify);
			return () => query?.removeEventListener?.("change", notify);
		},
		() => Boolean(window.matchMedia?.(REDUCED_MOTION)?.matches),
		() => false,
	);
}

/** One optional companion in the shell. Only animation/position preferences ever reach storage. */
export function LilNurdinCompanion() {
	const client = useQueryClient();
	const session = useSyncExternalStore(
		// Only new state: the cache also reports a query that is added while a component renders.
		(notify) =>
			client.getQueryCache().subscribe(({ type }) => {
				if (type === "updated") notify();
			}),
		() => client.getQueryState<Session>(["session"]),
		() => undefined,
	);
	const systemReducedMotion = useSystemReducedMotion();
	const [preferences, setPreferences] = useState<Preferences | null>(null);
	const [open, setOpen] = useState(false);
	const [work, setWork] = useState<PetWork | null>(null);
	const [preset, setPreset] = useState<{
		datasetId: string;
		question?: string;
		nonce: number;
	} | null>(null);
	const [settingsOpen, setSettingsOpen] = useState(false);
	const [panelMode, setPanelMode] = useState<"local" | "ai">("local");
	const [mood, setMood] = useState<PetMood>("idle");
	const [dragMood, setDragMood] = useState<"running-left" | "running-right" | null>(null);
	const [reaction, setReaction] = useState<PetMood | null>(null);
	const [lookDirection, setLookDirection] = useState<number | null>(null);
	const pet = useRef<HTMLButtonElement>(null);
	const toggle = useRef<HTMLButtonElement>(null);
	const settingsButton = useRef<HTMLButtonElement>(null);
	const settingsId = useId();
	const reactionTimer = useRef<number | undefined>(undefined);
	const lastHover = useRef(Number.NEGATIVE_INFINITY);
	const drag = useRef<{
		x: number;
		y: number;
		lastX: number;
		position: Position;
		moved: boolean;
	} | null>(null);
	const suppressClick = useRef(false);

	const motionReduced = systemReducedMotion || Boolean(preferences?.reduceMotion);
	const still = Boolean(preferences?.paused) || motionReduced;
	const scale = SIZE_SCALE[preferences?.size ?? DEFAULT_PREFERENCES.size];
	/** Reactions nobody asked for: hover, idle variations and mouse following. */
	const unsolicited = Boolean(preferences?.visible) && !still && !preferences?.quiet && !open;

	const react = useCallback((next: PetMood | null, ms = 0) => {
		window.clearTimeout(reactionTimer.current);
		setReaction(next);
		if (next) reactionTimer.current = window.setTimeout(() => setReaction(null), ms);
	}, []);
	useEffect(() => () => window.clearTimeout(reactionTimer.current), []);
	useEffect(() => {
		if (still || open || !preferences?.visible) react(null);
	}, [still, open, preferences?.visible, react]);

	useEffect(() => {
		if (!unsolicited) return;
		let index = 0;
		const timer = window.setInterval(() => {
			if (document.hidden || drag.current) return;
			const next = IDLE_REACTIONS[index++ % IDLE_REACTIONS.length];
			react(next, poseDuration(next));
		}, IDLE_REACTION_MS);
		return () => window.clearInterval(timer);
	}, [unsolicited, react]);

	useEffect(() => {
		setLookDirection(null);
		if (!unsolicited) return;
		const motion = window.matchMedia(REDUCED_MOTION);
		let frame = 0;
		const reset = () => setLookDirection(null);
		const follow = (event: PointerEvent) => {
			if (event.pointerType !== "mouse" || motion.matches || document.hidden || drag.current)
				return;
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(() => {
				if (motion.matches || document.hidden) return;
				const rect = pet.current?.getBoundingClientRect();
				if (!rect) return;
				const dx = event.clientX - rect.left - rect.width / 2;
				const dy = event.clientY - rect.top - rect.height / 2;
				setLookDirection(
					Math.hypot(dx, dy) < 28
						? null
						: (Math.round(Math.atan2(dx, -dy) / (Math.PI / 8)) + 16) % 16,
				);
			});
		};
		window.addEventListener("pointermove", follow, { passive: true });
		window.addEventListener("blur", reset);
		document.addEventListener("visibilitychange", reset);
		motion.addEventListener("change", reset);
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener("pointermove", follow);
			window.removeEventListener("blur", reset);
			document.removeEventListener("visibilitychange", reset);
			motion.removeEventListener("change", reset);
		};
	}, [unsolicited]);
	useEffect(() => {
		setPreferences(loadPreferences());
	}, []);
	useEffect(() => {
		if (preferences) savePreferences(preferences);
	}, [preferences]);
	useEffect(() => {
		const resize = () =>
			setPreferences((old) =>
				old ? { ...old, ...clampPosition(old, SIZE_SCALE[old.size]) } : old,
			);
		window.addEventListener("resize", resize);
		return () => window.removeEventListener("resize", resize);
	}, []);
	const update = (change: Partial<Preferences>) =>
		setPreferences((old) => {
			if (!old) return old;
			const next = { ...old, ...change };
			return { ...next, ...clampPosition(next, SIZE_SCALE[next.size]) };
		});
	const moveTo = (position: Position) =>
		setPreferences((old) =>
			old ? { ...old, ...clampPosition(position, SIZE_SCALE[old.size]) } : old,
		);
	const sessionAllowed = Boolean(
		session?.data && !session.error && session.data.auth_mode !== "disabled",
	);
	const sessionKey = session?.data?.person_id || "no-session";
	const canAsk = Boolean(preferences?.visible) && sessionAllowed;
	useEffect(
		() =>
			onAsk((detail) => {
				if (!canAsk) return;
				detail.handled = true;
				setPreset((old) => ({
					datasetId: detail.datasetId,
					question: detail.question,
					nonce: (old?.nonce ?? 0) + 1,
				}));
				setPanelMode("ai");
				setOpen(true);
				setMood("wave");
			}),
		[canAsk],
	);
	const close = () => {
		// A question is handed over once; reopening the chat must not bring it back.
		setPreset((old) => (old?.question ? null : old));
		setOpen(false);
		setMood("idle");
		(pet.current || toggle.current)?.focus();
	};
	const hide = () => {
		setOpen(false);
		setSettingsOpen(false);
		setMood("idle");
		setDragMood(null);
		drag.current = null;
		update({ visible: false });
		focusNext.current = "toggle";
	};
	// The header button only exists while the pet is hidden, so focus moves after the re-render.
	const focusNext = useRef<"toggle" | "pet" | null>(null);
	useEffect(() => {
		const next = focusNext.current;
		if (!next || preferences?.visible !== (next === "pet")) return;
		focusNext.current = null;
		(next === "pet" ? pet : toggle).current?.focus();
	}, [preferences?.visible]);
	const expired = session?.error instanceof ApiError && [401, 403].includes(session.error.status);
	const placement = {
		horizontal:
			preferences && preferences.right + 60 * scale < window.innerWidth / 2
				? ("right" as const)
				: ("left" as const),
		vertical:
			preferences && preferences.bottom + 130 * scale + 360 > window.innerHeight
				? ("below" as const)
				: ("above" as const),
	};
	return (
		<>
			<button
				ref={toggle}
				type="button"
				title="Show or hide Lil Nurdin"
				aria-label={preferences?.visible ? "Hide Lil Nurdin" : "Show Lil Nurdin"}
				aria-pressed={preferences?.visible ?? false}
				onClick={() => {
					setOpen(false);
					setSettingsOpen(false);
					setDragMood(null);
					drag.current = null;
					focusNext.current = preferences?.visible ? "toggle" : "pet";
					setPreferences((old) => ({
						...(old || DEFAULT_PREFERENCES),
						visible: !old?.visible,
					}));
				}}
				className={`min-h-11 shrink-0 rounded-md border border-line bg-surface px-3 text-xs ${
					preferences?.visible ? "hidden" : ""
				}`}
			>
				Lil Nurdin
			</button>
			{preferences?.visible && (
				<div
					data-testid="pet-container"
					data-size={preferences.size}
					className="group fixed z-40 flex flex-col items-center text-ink"
					style={{
						right: preferences.right,
						bottom: preferences.bottom,
						minWidth: Math.round(120 * scale),
					}}
				>
					{open && work ? <WorkBubble work={work} /> : null}
					<button
						ref={pet}
						type="button"
						aria-label="Ask Lil Nurdin. Drag to move, or use arrow keys."
						aria-expanded={open}
						// Faded while idle so the rows under it stay readable; solid as soon as it is in use.
						className={`touch-none rounded-xl outline-offset-2 drop-shadow-lg focus-visible:outline-2 focus-visible:outline-accent motion-safe:transition-opacity ${
							open || settingsOpen || work || dragMood
								? ""
								: "opacity-50 group-hover:opacity-100 group-focus-within:opacity-100"
						}`}
						onClick={() => {
							if (suppressClick.current) {
								suppressClick.current = false;
								return;
							}
							react(null);
							setSettingsOpen(false);
							setOpen((old) => !old);
							setPanelMode("local");
							setMood("wave");
						}}
						onPointerEnter={(event) => {
							if (event.pointerType !== "mouse" || !unsolicited || drag.current)
								return;
							const now = Date.now();
							if (now - lastHover.current < HOVER_COOLDOWN_MS) return;
							lastHover.current = now;
							react("curious", poseDuration("curious"));
						}}
						onPointerDown={(event) => {
							if (event.button !== 0) return;
							suppressClick.current = false;
							drag.current = {
								x: event.clientX,
								y: event.clientY,
								lastX: event.clientX,
								position: preferences,
								moved: false,
							};
							event.currentTarget.setPointerCapture(event.pointerId);
						}}
						onPointerMove={(event) => {
							const current = drag.current;
							if (!current) return;
							if (
								Math.hypot(event.clientX - current.x, event.clientY - current.y) > 6
							)
								current.moved = true;
							if (current.moved) {
								const dx = event.clientX - current.lastX;
								setDragMood((previous) =>
									dx < 0
										? "running-left"
										: dx > 0
											? "running-right"
											: (previous ?? "running-right"),
								);
								moveTo({
									right: current.position.right - (event.clientX - current.x),
									bottom: current.position.bottom - (event.clientY - current.y),
								});
							}
							current.lastX = event.clientX;
						}}
						onPointerUp={(event) => {
							const moved = drag.current?.moved || false;
							suppressClick.current = moved;
							drag.current = null;
							setDragMood(null);
							// Landing after a deliberate drag is a solicited reaction.
							if (moved && !still && !open) react("happy", poseDuration("happy"));
							if (event.currentTarget.hasPointerCapture(event.pointerId))
								event.currentTarget.releasePointerCapture(event.pointerId);
						}}
						onPointerCancel={() => {
							suppressClick.current = true;
							drag.current = null;
							setDragMood(null);
						}}
						onLostPointerCapture={() => {
							if (!drag.current) return;
							suppressClick.current = drag.current.moved;
							drag.current = null;
							setDragMood(null);
						}}
						onKeyDown={(event) => {
							const delta: Record<string, Position> = {
								ArrowLeft: { right: 16, bottom: 0 },
								ArrowRight: { right: -16, bottom: 0 },
								ArrowUp: { right: 0, bottom: 16 },
								ArrowDown: { right: 0, bottom: -16 },
							};
							if (event.key === "Home") {
								event.preventDefault();
								moveTo(DEFAULT_POSITION);
							} else if (delta[event.key]) {
								event.preventDefault();
								const step = delta[event.key];
								moveTo({
									right: preferences.right + step.right,
									bottom: preferences.bottom + step.bottom,
								});
								if (!still && !open && step.right !== 0)
									react(step.right > 0 ? "running-left" : "running-right", 400);
							}
						}}
					>
						<span
							className="relative block"
							style={{ width: 120 * scale, height: 130 * scale }}
						>
							<span
								className="absolute top-0 left-0 block origin-top-left"
								style={{ transform: scale === 1 ? undefined : `scale(${scale})` }}
							>
								<PetSprite
									mood={dragMood ?? (open ? mood : (reaction ?? mood))}
									lookDirection={unsolicited ? lookDirection : null}
									paused={still || (open && !dragMood)}
								/>
							</span>
						</span>
					</button>
					{/* Shown when pointed at or reached by keyboard, so an idle pet covers less. */}
					<div
						className={`flex items-center gap-1 rounded-full border border-line bg-bg px-2 py-1 text-xs shadow-sm motion-safe:transition-opacity ${
							open || settingsOpen
								? ""
								: "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
						}`}
					>
						<button
							ref={settingsButton}
							type="button"
							data-pet-settings-toggle="true"
							aria-label="Lil Nurdin settings"
							aria-expanded={settingsOpen}
							aria-controls={settingsOpen ? settingsId : undefined}
							className="rounded-sm px-1"
							onClick={() => {
								if (!settingsOpen) setOpen(false);
								setSettingsOpen((old) => !old);
							}}
						>
							Lil Nurdin <span aria-hidden="true">⚙</span>
						</button>
						<button
							type="button"
							aria-label="Hide Lil Nurdin companion"
							className="rounded-sm px-1 underline"
							onClick={hide}
						>
							Hide
						</button>
					</div>
					{settingsOpen && (
						<PetSettings
							id={settingsId}
							preferences={preferences}
							systemReducedMotion={systemReducedMotion}
							update={update}
							resetPosition={() => moveTo(DEFAULT_POSITION)}
							hide={hide}
							placement={placement}
							close={(returnFocus) => {
								setSettingsOpen(false);
								if (returnFocus) settingsButton.current?.focus();
							}}
						/>
					)}
				</div>
			)}
			{preferences?.visible && open && panelMode === "local" && (
				<LocalHelpPanel
					close={close}
					openAi={() => {
						setPanelMode("ai");
						setMood("wave");
					}}
					paused={still}
					motionReduced={motionReduced}
					togglePause={() => update({ paused: !preferences.paused })}
				/>
			)}
			{preferences?.visible && open && panelMode === "ai" && (
				<AssistantPanel
					key={`${sessionKey}:${expired}`}
					close={close}
					localHelp={() => {
						setPanelMode("local");
						setMood("idle");
					}}
					sessionAllowed={sessionAllowed}
					preset={preset}
					onWork={setWork}
					setMood={setMood}
					mood={mood}
					paused={still}
					motionReduced={motionReduced}
					togglePause={() => update({ paused: !preferences.paused })}
				/>
			)}
		</>
	);
}
