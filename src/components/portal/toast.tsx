"use client";

import { useEffect, useState } from "react";

const EVENT = "antasena:toast";

/** Shows one line at the top of the page for a few seconds. */
export function toast(text: string) {
	window.dispatchEvent(new CustomEvent(EVENT, { detail: text }));
}

/** For a button of the design that has nothing behind it yet: it says so and changes nothing. */
export function sampleOnly(what: string) {
	toast(`${what}: sample only, nothing was changed`);
}

export function Toaster() {
	const [text, setText] = useState("");
	useEffect(() => {
		let timer: ReturnType<typeof setTimeout>;
		const show = (event: Event) => {
			setText(String((event as CustomEvent<string>).detail));
			clearTimeout(timer);
			timer = setTimeout(() => setText(""), 2600);
		};
		window.addEventListener(EVENT, show);
		return () => {
			clearTimeout(timer);
			window.removeEventListener(EVENT, show);
		};
	}, []);
	return (
		// Always in the page: a live region that appears together with its text is often not read out.
		<output className="fixed z-[99]">
			{text ? <span className="toast">{text}</span> : null}
		</output>
	);
}
