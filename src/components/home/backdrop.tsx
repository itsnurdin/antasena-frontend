"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

type Rgb = string;
const GREEN: Rgb = "32,61,40";
const GOLD: Rgb = "202,170,91";
const SAGE: Rgb = "186,206,186";
const CREAM: Rgb = "239,230,204";

/** Soft lights: place, size, drift, speed and start as shares of the screen, then their colours. */
const LIGHTS = [
	{
		x: 0.16,
		y: 0.2,
		r: 0.5,
		dx: 0.1,
		dy: 0.08,
		speed: 0.21,
		at: 0,
		light: SAGE,
		dark: GREEN,
		a: 0.95,
	},
	{
		x: 0.86,
		y: 0.14,
		r: 0.44,
		dx: 0.09,
		dy: 0.1,
		speed: 0.17,
		at: 1.9,
		light: GOLD,
		dark: GOLD,
		a: 0.5,
	},
	{
		x: 0.74,
		y: 0.84,
		r: 0.54,
		dx: 0.12,
		dy: 0.07,
		speed: 0.14,
		at: 3.4,
		light: SAGE,
		dark: GREEN,
		a: 1,
	},
	{
		x: 0.2,
		y: 0.9,
		r: 0.42,
		dx: 0.08,
		dy: 0.09,
		speed: 0.19,
		at: 4.6,
		light: GOLD,
		dark: GOLD,
		a: 0.38,
	},
	{
		x: 0.5,
		y: 0.48,
		r: 0.4,
		dx: 0.15,
		dy: 0.12,
		speed: 0.12,
		at: 5.7,
		light: CREAM,
		dark: SAGE,
		a: 0.5,
	},
];

/** Until when somebody counts as typing, on the clock of `performance.now()`. */
let typingUntil = 0;
export const stirBackdrop = () => {
	typingUntil = performance.now() + 900;
};

interface Scene {
	width: number;
	height: number;
	dark: boolean;
	background: string;
	/** Seconds of movement so far. */
	time: number;
	/** 0 at rest, up to 1 while an answer is coming. */
	energy: number;
	px: number;
	py: number;
}

function draw(ctx: CanvasRenderingContext2D, scene: Scene) {
	const { width: w, height: h, dark, time: t, energy, px, py } = scene;
	ctx.globalCompositeOperation = "source-over";
	ctx.fillStyle = scene.background;
	ctx.fillRect(0, 0, w, h);
	ctx.globalCompositeOperation = dark ? "screen" : "multiply";
	const glow = 1 + energy * (0.16 + 0.07 * Math.sin(t * 2.2));
	for (const light of LIGHTS) {
		const angle = t * light.speed + light.at;
		const cx = (light.x + Math.sin(angle) * light.dx + px * 0.05) * w;
		const cy = (light.y + Math.cos(angle * 1.27) * light.dy + py * 0.05) * h;
		const radius = light.r * Math.max(w, h) * (1 + 0.07 * Math.sin(angle * 1.9)) * glow;
		const colour = dark ? light.dark : light.light;
		const strength = !dark ? 0.8 : colour === GOLD ? 0.5 : colour === SAGE ? 0.22 : 1.05;
		const alpha = Math.min(1, light.a * strength * glow);
		const fill = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
		fill.addColorStop(0, `rgba(${colour},${alpha})`);
		fill.addColorStop(0.5, `rgba(${colour},${alpha * 0.42})`);
		fill.addColorStop(1, `rgba(${colour},0)`);
		ctx.fillStyle = fill;
		ctx.fillRect(0, 0, w, h);
	}
	for (const n of [0, 1]) {
		const middle = (i: number) =>
			h * (0.42 + n * 0.24 + py * 0.04) +
			Math.sin(i * 0.31 + t * 0.34 + n * 2.1) * h * 0.1 +
			Math.sin(i * 0.12 - t * 0.22 + n) * h * 0.08;
		const half = (i: number) =>
			h * (0.07 + 0.045 * Math.sin(i * 0.2 + t * 0.27 + n * 3)) * glow;
		const colour = n ? GOLD : dark ? SAGE : GREEN;
		const alpha = (dark ? 0.13 : n ? 0.26 : 0.1) * glow;
		const fill = ctx.createLinearGradient(0, 0, w, 0);
		fill.addColorStop(0, `rgba(${colour},0)`);
		fill.addColorStop(0.35 + n * 0.25, `rgba(${colour},${alpha})`);
		fill.addColorStop(1, `rgba(${colour},0)`);
		ctx.beginPath();
		for (let i = 0; i <= 30; i++) ctx.lineTo((i / 30) * w, middle(i) - half(i));
		for (let i = 30; i >= 0; i--) ctx.lineTo((i / 30) * w, middle(i) + half(i));
		ctx.closePath();
		ctx.fillStyle = fill;
		ctx.fill();
	}
}

/**
 * Five lights and two ribbons on a quarter-size canvas, about 30 frames a second. It leans to the
 * pointer and moves faster during an answer. With reduced motion it is one still picture; in a
 * hidden tab it stops.
 */
function paint(canvas: HTMLCanvasElement, busy: () => boolean) {
	const ctx = canvas.getContext("2d");
	if (!ctx || !window.matchMedia) return () => {};
	const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
	const scene: Scene = {
		width: 0,
		height: 0,
		dark: false,
		background: "",
		time: 30,
		energy: 0,
		px: 0,
		py: 0,
	};
	const pointer = { x: 0, y: 0 };
	let frame = 0;
	let last = 0;
	const step = (now: number) => {
		frame = requestAnimationFrame(step);
		if (now - last < 31) return;
		const passed = Math.min(0.08, (now - last) / 1000);
		last = now;
		const goal = busy() ? 1 : typingUntil > now ? 0.5 : 0;
		scene.energy += (goal - scene.energy) * 0.07;
		scene.time += passed * (1 + scene.energy * 1.15);
		scene.px += (pointer.x - scene.px) * 0.05;
		scene.py += (pointer.y - scene.py) * 0.05;
		draw(ctx, scene);
	};
	const sync = () => {
		cancelAnimationFrame(frame);
		const width = Math.max(120, window.innerWidth >> 2);
		const height = Math.max(120, window.innerHeight >> 2);
		// Setting the size clears the canvas, so only when it changed.
		if (width !== scene.width || height !== scene.height) {
			canvas.width = scene.width = width;
			canvas.height = scene.height = height;
		}
		const root = document.documentElement;
		scene.dark = root.classList.contains("dark");
		scene.background = getComputedStyle(root).getPropertyValue("--bg").trim();
		draw(ctx, scene);
		if (!document.hidden && !calm.matches) frame = requestAnimationFrame(step);
	};
	const move = (event: PointerEvent) => {
		pointer.x = (event.clientX / window.innerWidth) * 2 - 1;
		pointer.y = (event.clientY / window.innerHeight) * 2 - 1;
	};
	const theme = new MutationObserver(sync);
	theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
	window.addEventListener("pointermove", move, { passive: true });
	window.addEventListener("resize", sync);
	document.addEventListener("visibilitychange", sync);
	calm.addEventListener("change", sync);
	sync();
	return () => {
		cancelAnimationFrame(frame);
		theme.disconnect();
		window.removeEventListener("pointermove", move);
		window.removeEventListener("resize", sync);
		document.removeEventListener("visibilitychange", sync);
		calm.removeEventListener("change", sync);
	};
}

export function Backdrop({ busy }: { busy: boolean }) {
	const canvas = useRef<HTMLCanvasElement>(null);
	const isBusy = useRef(busy);
	isBusy.current = busy;
	const [ready, setReady] = useState(false);
	useEffect(() => setReady(true), []);
	useEffect(() => {
		if (ready && canvas.current) return paint(canvas.current, () => isBusy.current);
	}, [ready]);
	// Outside the page: a fixed box inside a container would be cut to that container.
	return ready
		? createPortal(
				<div className="bg" aria-hidden="true">
					<canvas ref={canvas} />
				</div>,
				document.body,
			)
		: null;
}
