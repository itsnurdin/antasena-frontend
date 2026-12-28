import { createBrain, FPS } from "./octo-brain";
import type { OctoScene } from "./octo-scene";

/** On <html> while Octo stands in for the native pointer. See octo-cursor.css. */
const ACTIVE = "octo-cursor-on";
const CLICKABLE =
	"a[href], button, summary, label, select, input:not([type=text], [type=search]), [role=button], [role=option], [role=tab], [role=switch]";

/**
 * Follow the pointer inside `host` and draw Octo until the returned function is called.
 * The native pointer is hidden only while Octo is on screen, never before he has been drawn.
 * Listeners only watch: they are passive and never stop an event.
 */
export function runOcto(host: HTMLElement, scene: OctoScene, onError: () => void): () => void {
	const root = document.documentElement;
	const brain = createBrain(performance.now());
	const watching = new AbortController();
	let shown = false;
	let dialog: Element | null = null;
	let last: { x: number; y: number } | null = null;
	let dx = 0;
	let dy = 0;
	let overTarget = false;
	let drawnAt = performance.now();

	function show() {
		shown = true;
		host.showPopover();
		root.classList.add(ACTIVE);
	}
	function hide() {
		last = null;
		if (!shown) return;
		shown = false;
		root.classList.remove(ACTIVE);
		host.hidePopover();
	}
	function stop() {
		watching.abort();
		clearInterval(timer);
		hide();
	}
	function draw() {
		if (document.hidden) return;
		const now = performance.now();
		// A modal dialog opens above everything that was open before it, so go back on top.
		const open = document.querySelector("dialog[open]");
		if (shown && open && open !== dialog) {
			host.hidePopover();
			host.showPopover();
		}
		dialog = open;
		const shot = brain.tick({ dx, dy, dt: (now - drawnAt) / 1000, now, overTarget });
		dx = dy = 0;
		drawnAt = now;
		try {
			scene.draw(shot);
		} catch {
			stop();
			onError();
		}
	}

	const watch = { capture: true, passive: true, signal: watching.signal } as const;
	window.addEventListener(
		"pointermove",
		(event) => {
			if (event.pointerType === "touch") {
				hide();
				return;
			}
			if (last) {
				dx += event.clientX - last.x;
				dy += event.clientY - last.y;
			}
			last = { x: event.clientX, y: event.clientY };
			host.style.transform = `translate(${event.clientX}px, ${event.clientY}px)`;
			if (!shown) show();
			const target = event.target instanceof Element ? event.target : null;
			overTarget = !!target?.closest(CLICKABLE);
			host.toggleAttribute("data-target", overTarget);
			// Text fields, resize handles and disabled buttons keep their native pointer: drop the dot there.
			host.toggleAttribute(
				"data-native",
				!!target && getComputedStyle(target).cursor !== "none",
			);
		},
		watch,
	);
	window.addEventListener(
		"pointerdown",
		(event) => {
			if (event.pointerType === "touch") hide();
			else brain.press(event.button, performance.now());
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

	// Nothing to draw while the mouse is outside the window.
	const timer = setInterval(() => {
		if (shown) draw();
	}, 1000 / FPS);
	draw();
	return stop;
}
