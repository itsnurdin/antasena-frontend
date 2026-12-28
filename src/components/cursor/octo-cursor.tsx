"use client";

import { useEffect, useRef } from "react";
import "./octo-cursor.css";
import { octoCursor, setOctoFailed, useReducedMotion } from "./octo-preference";

/** Octo as the mouse pointer. three.js is fetched only once the reader has turned him on. */
export function OctoCursor() {
	const enabled = octoCursor.use();
	const still = useReducedMotion();
	return enabled && !still ? <Octo /> : null;
}

function Octo() {
	const host = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const element = host.current;
		if (!element) return;
		// A fresh canvas each time: one whose graphics context was given up cannot be used again.
		const canvas = document.createElement("canvas");
		element.append(canvas);
		let ended = false;
		let cleanup = () => {};
		function end() {
			ended = true;
			cleanup();
			cleanup = () => {};
			canvas.remove();
		}
		function fail() {
			if (ended) return;
			end();
			setOctoFailed(true);
		}
		async function start(box: HTMLElement) {
			const [{ createOctoScene }, { runOcto }] = await Promise.all([
				import("./octo-scene"),
				import("./run-octo"),
			]);
			if (ended) return;
			const scene = await createOctoScene(canvas, fail);
			if (ended) {
				scene.dispose();
				return;
			}
			cleanup = scene.dispose;
			const stop = runOcto(box, scene, fail);
			// The first drawing already failed: nothing is left to stop.
			if (ended) return;
			cleanup = () => {
				stop();
				scene.dispose();
			};
		}
		setOctoFailed(false);
		start(element).catch(fail);
		return end;
	}, []);
	return <div ref={host} popover="manual" aria-hidden="true" className="octo-cursor" />;
}
