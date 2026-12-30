"use client";

import { useIsFetching } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import "./octo-cursor.css";
import { octoCursor, octoMint, setOctoFailed, useReducedMotion } from "./octo-preference";
import type { OctoWishes } from "./run-octo";

/** Delta as the mouse pointer. three.js is fetched only once the reader has turned him on. */
export function OctoCursor() {
	const enabled = octoCursor.use();
	const still = useReducedMotion();
	return enabled && !still ? <Delta /> : null;
}

/** Data that comes at once needs no juggling act. */
const LOADING_AFTER_MS = 250;

/** Whether the page has been waiting for a while for data it has never had. Refreshes do not count. */
function useLoading(): boolean {
	const waiting = useIsFetching({ predicate: ({ state }) => state.status === "pending" }) > 0;
	const [loading, setLoading] = useState(false);
	useEffect(() => {
		if (!waiting) return;
		const timer = setTimeout(() => setLoading(true), LOADING_AFTER_MS);
		return () => {
			clearTimeout(timer);
			setLoading(false);
		};
	}, [waiting]);
	return loading;
}

function Delta() {
	const host = useRef<HTMLDivElement>(null);
	const mint = octoMint.use();
	const loading = useLoading();
	const wishes = useRef<OctoWishes>({ mint, loading });
	useEffect(() => {
		wishes.current = { mint, loading };
	}, [mint, loading]);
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
			const stop = runOcto(box, canvas, scene, () => wishes.current, fail);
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
