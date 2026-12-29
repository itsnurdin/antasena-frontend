import { type Box, createBody, type Leash, type Point } from "./octo-body";
import { createBrain, FPS } from "./octo-brain";
import { CANVAS_SIZE, MAX_ARM } from "./octo-camera";
import type { OctoScene } from "./octo-scene";
import { createShakeWatch } from "./octo-shake";

/** On <html> while Octo stands in for the native pointer. See octo-cursor.css. */
const ACTIVE = "octo-cursor-on";
const CLICKABLE =
	"a[href], button, summary, label, select, input:not([type=text], [type=search]), [role=button], [role=option], [role=tab], [role=switch]";

/** CSS pixels a second. A pointer that only crosses a table is not reaching for its rows. */
const PASSING = 1100;
/** Faster than this he is still on his way, and keeps his arms to himself. */
const TRAVELLING = 700;
/** An arm waits this long for the next target, so it does not let go between two menu items. */
const LINGER_MS = 160;
/** How far a pressed pointer goes before it is a drag. */
const DRAG_FROM = 6;
const RING_MS = 600;

export interface OctoWishes {
	mint: boolean;
	/** The page is waiting for data. */
	loading: boolean;
}

/**
 * Follow the pointer inside `host` and draw Octo until the returned function is called.
 * The native pointer is hidden only while Octo is on screen, never before he has been drawn.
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
	let dialog: Element | null = null;
	let pointer: Point = { x: 0, y: 0 };
	let pointerSpeed = 0;
	let movedAt = start;
	let target: Element | null = null;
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
		host.showPopover();
		root.classList.add(ACTIVE);
		drawnAt = performance.now();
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
		if (found !== target) {
			target = found;
			fresh = true;
		}
		// Text fields, resize handles and disabled buttons keep their native pointer: drop the dot there.
		native = !!element && getComputedStyle(element).cursor !== "none";
		host.toggleAttribute("data-target", !!found);
		host.toggleAttribute("data-native", native);
	}

	/** What he would cover at a point of the page. Asked only when he looks for a place to stand. */
	function crowd(x: number, y: number): number {
		const element = document.elementFromPoint?.(x, y);
		if (!element) return 0;
		if (element.closest(CLICKABLE)) return 1;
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
		const dt = Math.min(0.1, Math.max(0.001, (now - drawnAt) / 1000));
		drawnAt = now;
		// A modal dialog opens above everything that was open before it, so go back on top.
		const open = document.querySelector("dialog[open]");
		if (shown && open && open !== dialog) {
			host.hidePopover();
			host.showPopover();
		}
		dialog = open;
		// The page can change or scroll under a pointer that lies still.
		if (shown && now - checkedAt > 200) {
			checkedAt = now;
			if (!pressed) look(document.elementFromPoint?.(pointer.x, pointer.y) ?? target);
		}
		if (now - movedAt > 60) pointerSpeed = 0;

		const dragging = !!pressed?.dragging;
		const leash: Leash = dragging ? "drag" : target && !native ? "reach" : "free";
		if (shown) {
			body.step({
				pointer,
				// While an arm waits for the next target he waits too.
				leash: leash === "free" && reaching ? "reach" : leash,
				view: { width: window.innerWidth, height: window.innerHeight },
				dt,
				target: target?.getBoundingClientRect() as Box | undefined,
				crowd: leash === "reach" ? crowd : undefined,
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
			// The arm is the pointer now, so the dot would only be in its way.
			host.toggleAttribute("data-attached", result.attached && !native);
			cost += (performance.now() - began - cost) * 0.1;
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
		const wait = active ? Math.max(1000 / 60, cost * 3) : rest;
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
