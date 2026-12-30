import { type Box, createBody, type Leash, type Point } from "./octo-body";
import { createBrain, FPS } from "./octo-brain";
import { CANVAS_SIZE, MAX_ARM } from "./octo-camera";
import type { OctoScene } from "./octo-scene";
import { createShakeWatch } from "./octo-shake";

/** On <html> while Delta stands in for the native pointer. See octo-cursor.css. */
const ACTIVE = "octo-cursor-on";
const CLICKABLE =
	"a[href], button, summary, label, select, input:not([type=text], [type=search]), [role=button], [role=option], [role=tab], [role=switch]";

const FIELD = "input, textarea, [contenteditable=true]";

/** CSS pixels a second. A pointer that only crosses a table is not reaching for its rows. */
const PASSING = 1100;
/** Faster than this he is still on his way, and keeps his arms to himself. */
const TRAVELLING = 700;
/** An arm waits this long for the next target, so it does not let go between two menu items. */
const LINGER_MS = 160;
/** How far a pressed pointer goes before it is a drag. */
const DRAG_FROM = 6;
const RING_MS = 600;
/** He may take one part in this many of the time. */
const SHARE = 3;

export interface OctoWishes {
	mint: boolean;
	/** The page is waiting for data. */
	loading: boolean;
}

/**
 * Follow the pointer inside `host` and draw Delta until the returned function is called.
 * The native pointer is hidden only while Delta is on screen, never before he has been drawn.
 * Listeners only watch: they are passive and never stop an event.
 */
export function runOcto(
	host: HTMLElement,
	canvas: HTMLElement,
	scene: OctoScene,
	wishes: () => OctoWishes,
	onError: () => void,
): () => void {
	const root = document.documentElement;
	const start = performance.now();
	const brain = createBrain(start);
	const body = createBody();
	const shaking = createShakeWatch();
	const watching = new AbortController();
	// The exact point. It moves with every event, whatever he is doing.
	const point = document.createElement("i");
	point.className = "octo-point";
	host.append(point);

	let shown = false;
	let dialogs: Element[] = [];
	let pointer: Point = { x: 0, y: 0 };
	let pointerSpeed = 0;
	let movedAt = start;
	let target: Element | null = null;
	/** The text field under the pointer. */
	let field: Element | null = null;
	let fresh = false;
	let native = false;
	let pressed: { at: Point; dragging: boolean } | null = null;
	let reaching = false;
	let wantedAt = Number.NEGATIVE_INFINITY;
	let settling = false;
	let drawnAt = start;
	let checkedAt = start;
	/** Milliseconds one drawing takes, smoothed. */
	let cost = 4;
	let frame = 0;

	function show() {
		shown = true;
		dialogs = [...document.querySelectorAll("dialog[open]")];
		// First at his new place, so nothing old is seen.
		draw(performance.now());
		if (!shown) return;
		host.showPopover();
		root.classList.add(ACTIVE);
		frame = requestAnimationFrame(loop);
	}
	function hide() {
		pressed = null;
		reaching = false;
		if (!shown) return;
		shown = false;
		cancelAnimationFrame(frame);
		shaking.clear();
		body.leave();
		root.classList.remove(ACTIVE);
		host.removeAttribute("data-attached");
		host.hidePopover();
	}
	function stop() {
		watching.abort();
		hide();
		point.remove();
		for (const ring of host.querySelectorAll(".octo-ring")) ring.remove();
	}

	function look(element: Element | null) {
		const found = element?.closest(CLICKABLE) ?? null;
		// Text fields, resize handles and disabled buttons keep their native pointer: drop the dot there.
		native = !!element && getComputedStyle(element).cursor !== "none";
		const typing = native && element?.matches(FIELD) ? element : null;
		if (found !== target || typing !== field) {
			target = found;
			field = typing;
			fresh = true;
		}
		host.toggleAttribute("data-native", native);
	}

	/** What he would cover at a point of the page. Asked only when he looks for a place to stand. */
	function crowd(x: number, y: number): number {
		const element = document.elementFromPoint?.(x, y);
		if (!element) return 0;
		if (element.closest(CLICKABLE) || element.matches(FIELD)) return 1;
		const text = [...element.childNodes].some(
			(node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
		);
		return text ? 0.5 : 0;
	}

	/** What an arm should be on right now, relative to him. */
	function reachFor(now: number): Point | null {
		const offset = { x: pointer.x - body.at.x, y: pointer.y - body.at.y };
		const dragging = !!pressed?.dragging;
		const wanted = dragging || (!!target && !native);
		if (wanted) wantedAt = now;
		const inReach = Math.hypot(offset.x, offset.y) < MAX_ARM;
		const calm = Math.hypot(body.velocity.x, body.velocity.y) < TRAVELLING;
		reaching =
			inReach &&
			brain.free &&
			(reaching
				? now - wantedAt < LINGER_MS
				: wanted && (dragging || (calm && pointerSpeed < PASSING)));
		return reaching ? offset : null;
	}

	function draw(now: number) {
		// A tab that was in the background goes on from where it was.
		const dt = Math.min(0.2, Math.max(0.001, (now - drawnAt) / 1000));
		drawnAt = now;
		// A modal dialog opens above everything that was open before it, so go back on top.
		const open = [...document.querySelectorAll("dialog[open]")];
		if (shown && open.some((dialog) => !dialogs.includes(dialog))) {
			host.hidePopover();
			host.showPopover();
		}
		dialogs = open;
		// The page can change or scroll under a pointer that lies still.
		// Under the native pointer more often: it must not go before the dot is back.
		const check = shown && (native || now - checkedAt > 200);
		if (check) {
			checkedAt = now;
			if (!pressed) look(document.elementFromPoint?.(pointer.x, pointer.y) ?? target);
		}
		if (now - movedAt > 60) pointerSpeed = 0;

		const dragging = !!pressed?.dragging;
		const still = field ? "field" : target && !native ? "reach" : "free";
		const leash: Leash = dragging ? "drag" : still;
		if (shown) {
			body.step({
				pointer,
				// While an arm waits for the next target he waits too.
				leash: leash === "free" && reaching ? "reach" : leash,
				view: { width: window.innerWidth, height: window.innerHeight },
				dt,
				target: (field ?? target)?.getBoundingClientRect() as Box | undefined,
				crowd: leash === "reach" || leash === "field" ? crowd : undefined,
				check: check && !pressed && pointerSpeed < 40,
				settle: fresh && pointerSpeed < PASSING,
				stay: brain.staying,
			});
			if (pointerSpeed < PASSING) fresh = false;
			const half = CANVAS_SIZE / 2;
			canvas.style.transform = `translate(${body.at.x - half}px, ${body.at.y - half}px)`;
		}
		const reach = shown ? reachFor(now) : null;
		const { mint, loading } = wishes();
		const shot = brain.tick({
			vx: body.velocity.x,
			vy: body.velocity.y,
			dt,
			now,
			loading,
			reaching,
		});
		try {
			const began = performance.now();
			const result = scene.draw({ shot, reach, held: !!pressed, dragging, mint, dt });
			settling = result.settling;
			// One hiccup says little about the next drawing.
			const took = Math.min(performance.now() - began, cost + 8);
			cost += (took - cost) * 0.1;
			// The arm is the pointer now, so the dot would only be in its way. On a slow computer the
			// arm trails behind the mouse, and the dot does not.
			host.toggleAttribute("data-attached", result.attached && !native && cost * SHARE < 34);
		} catch {
			stop();
			onError();
		}
	}

	function loop(now: number) {
		frame = requestAnimationFrame(loop);
		const active = settling || body.moving || !!pressed || now - movedAt < 400 || !brain.calm;
		// Up to 60 drawings a second while something moves, fewer on a slow computer, 12 at rest, 6 asleep.
		const rest = brain.asleep ? 2000 / FPS : 1000 / FPS;
		const wait = active ? Math.max(1000 / 60, cost * SHARE) : rest;
		if (now - drawnAt >= wait - 3) draw(now);
	}

	function ring(at: Point) {
		const element = document.createElement("i");
		element.className = "octo-ring";
		element.style.translate = `${at.x}px ${at.y}px`;
		host.append(element);
		setTimeout(() => element.remove(), RING_MS);
	}

	const watch = { capture: true, passive: true, signal: watching.signal } as const;
	window.addEventListener(
		"pointermove",
		(event) => {
			if (event.pointerType === "touch") {
				hide();
				return;
			}
			const now = performance.now();
			const next = { x: event.clientX, y: event.clientY };
			if (shown) {
				const distance = Math.hypot(next.x - pointer.x, next.y - pointer.y);
				const speed = distance / Math.max(0.004, (now - movedAt) / 1000);
				pointerSpeed += (speed - pointerSpeed) * 0.4;
				if (distance > 0) brain.stir(now);
			}
			movedAt = now;
			pointer = next;
			point.style.transform = `translate(${next.x}px, ${next.y}px)`;
			// First, because it decides which pointer the element below shows.
			if (!shown) show();
			look(event.target instanceof Element ? event.target : null);
			// The button came up where the page could not see it.
			if (pressed && event.buttons === 0) pressed = null;
			if (pressed) {
				if (Math.hypot(next.x - pressed.at.x, next.y - pressed.at.y) > DRAG_FROM)
					pressed.dragging = true;
			} else {
				const shake = shaking.move(next.x, next.y, now);
				if (shake) brain.shake(shake, now);
			}
		},
		watch,
	);
	window.addEventListener(
		"pointerdown",
		(event) => {
			if (event.pointerType === "touch") {
				hide();
				return;
			}
			const now = performance.now();
			const at = { x: event.clientX, y: event.clientY };
			pressed = { at, dragging: false };
			shaking.clear();
			if (shown) ring(at);
			// On something he already has an arm there; all eight come down for the middle button.
			if (target && event.button !== 1) brain.stir(now);
			else brain.press(event.button, now);
		},
		watch,
	);
	window.addEventListener(
		"pointerup",
		() => {
			pressed = null;
		},
		watch,
	);
	window.addEventListener(
		"wheel",
		(event) => brain.scroll(event.deltaY, performance.now()),
		watch,
	);
	// The browser takes the pointer over, for example to drag a link.
	window.addEventListener("pointercancel", hide, watch);
	root.addEventListener("pointerleave", hide, { signal: watching.signal });

	draw(performance.now());
	return stop;
}
