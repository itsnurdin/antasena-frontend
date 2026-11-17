"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ApiError } from "@/lib/api";
import type { Session } from "@/lib/operations-api";
import { AssistantPanel } from "./assistant-panel";
import { LocalHelpPanel } from "./local-help";
import { type PetMood, PetSprite } from "./pet-sprite";

const PREF = "antasena:lil-nurdin:preferences:v1";
type Position = { right: number; bottom: number };
type Preferences = Position & { visible: boolean; paused: boolean };
const INITIAL: Preferences = { visible: true, paused: false, right: 20, bottom: 20 };

export function clampPosition(position: Position): Position {
	return {
		right: Math.max(8, Math.min(position.right, Math.max(8, window.innerWidth - 136))),
		bottom: Math.max(8, Math.min(position.bottom, Math.max(8, window.innerHeight - 180))),
	};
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
		return INITIAL;
	}
}

/** One optional companion in the shell. Only animation/position preferences ever reach storage. */
export function LilNurdinCompanion() {
	const client = useQueryClient();
	const session = useSyncExternalStore(
		(notify) => client.getQueryCache().subscribe(notify),
		() => client.getQueryState<Session>(["session"]),
		() => undefined,
	);
	const [preferences, setPreferences] = useState<Preferences | null>(null);
	const [open, setOpen] = useState(false);
	const [panelMode, setPanelMode] = useState<"local" | "ai">("local");
	const [mood, setMood] = useState<PetMood>("idle");
	const [dragMood, setDragMood] = useState<"running-left" | "running-right" | null>(null);
	const [lookDirection, setLookDirection] = useState<number | null>(null);
	const pet = useRef<HTMLButtonElement>(null);
	const toggle = useRef<HTMLButtonElement>(null);
	const drag = useRef<{
		x: number;
		y: number;
		lastX: number;
		position: Position;
		moved: boolean;
	} | null>(null);
	const suppressClick = useRef(false);
	useEffect(() => {
		setLookDirection(null);
		if (!preferences?.visible || preferences.paused || open) return;
		const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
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
	}, [preferences?.visible, preferences?.paused, open]);
	useEffect(() => {
		setPreferences(loadPreferences());
	}, []);
	useEffect(() => {
		if (!preferences) return;
		try {
			localStorage.setItem(PREF, JSON.stringify(preferences));
		} catch {
			/* Preference storage is optional. */
		}
	}, [preferences]);
	useEffect(() => {
		const resize = () =>
			setPreferences((old) => (old ? { ...old, ...clampPosition(old) } : old));
		window.addEventListener("resize", resize);
		return () => window.removeEventListener("resize", resize);
	}, []);
	const sessionAllowed = Boolean(
		session?.data && !session.error && session.data.auth_mode !== "disabled",
	);
	const sessionKey = session?.data?.person_id || "no-session";
	const close = () => {
		setOpen(false);
		setMood("idle");
		(pet.current || toggle.current)?.focus();
	};
	const expired = session?.error instanceof ApiError && [401, 403].includes(session.error.status);
	return (
		<>
			<button
				ref={toggle}
				type="button"
				title="Show or hide Lil Durin"
				aria-label={preferences?.visible ? "Hide Lil Durin" : "Show Lil Durin"}
				aria-pressed={preferences?.visible ?? false}
				onClick={() => {
					setOpen(false);
					setDragMood(null);
					drag.current = null;
					setPreferences((old) => ({ ...(old || INITIAL), visible: !old?.visible }));
				}}
				className="shrink-0 rounded-md border border-line bg-surface px-2 py-1 text-xs"
			>
				Lil Durin
			</button>
			{preferences?.visible && (
				<div
					className="fixed z-40 flex w-[120px] flex-col items-center text-ink"
					style={{ right: preferences.right, bottom: preferences.bottom }}
				>
					<button
						ref={pet}
						type="button"
						aria-label="Ask Lil Durin. Drag to move, or use arrow keys."
						aria-expanded={open}
						className="touch-none rounded-xl outline-offset-2 drop-shadow-lg focus-visible:outline-2 focus-visible:outline-accent"
						onClick={() => {
							if (suppressClick.current) {
								suppressClick.current = false;
								return;
							}
							setOpen((old) => !old);
							setPanelMode("local");
							setMood("wave");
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
								setPreferences((old) =>
									old
										? {
												...old,
												...clampPosition({
													right:
														current.position.right -
														(event.clientX - current.x),
													bottom:
														current.position.bottom -
														(event.clientY - current.y),
												}),
											}
										: old,
								);
							}
							current.lastX = event.clientX;
						}}
						onPointerUp={(event) => {
							suppressClick.current = drag.current?.moved || false;
							drag.current = null;
							setDragMood(null);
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
								setPreferences((old) =>
									old ? { ...old, ...clampPosition(INITIAL) } : old,
								);
							} else if (delta[event.key]) {
								event.preventDefault();
								const step = delta[event.key];
								setPreferences((old) =>
									old
										? {
												...old,
												...clampPosition({
													right: old.right + step.right,
													bottom: old.bottom + step.bottom,
												}),
											}
										: old,
								);
							}
						}}
					>
						<PetSprite
							mood={dragMood ?? mood}
							lookDirection={!open && !preferences.paused ? lookDirection : null}
							paused={preferences.paused || (open && !dragMood)}
						/>
					</button>
					<div className="flex items-center gap-1 rounded-full border border-line bg-bg px-2 py-1 text-[11px] shadow-sm">
						<span>Lil Durin</span>
						<button
							type="button"
							aria-label="Hide Lil Durin companion"
							className="rounded px-1 underline"
							onClick={() => {
								setOpen(false);
								setMood("idle");
								setPreferences((old) => (old ? { ...old, visible: false } : old));
								toggle.current?.focus();
							}}
						>
							Hide
						</button>
					</div>
				</div>
			)}
			{preferences?.visible && open && panelMode === "local" && (
				<LocalHelpPanel
					close={close}
					openAi={() => {
						setPanelMode("ai");
						setMood("wave");
					}}
					paused={preferences.paused}
					togglePause={() =>
						setPreferences((old) => (old ? { ...old, paused: !old.paused } : old))
					}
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
					setMood={setMood}
					mood={mood}
					paused={preferences.paused}
					togglePause={() =>
						setPreferences((old) => (old ? { ...old, paused: !old.paused } : old))
					}
				/>
			)}
		</>
	);
}
