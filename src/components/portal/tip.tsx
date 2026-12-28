"use client";

import { useEffect, useState } from "react";

/** The name of a menu entry that shows only its icon, beside the pointer or the focused entry. */
export function Tip() {
	const [tip, setTip] = useState<{ text: string; left: number; top: number } | null>(null);
	useEffect(() => {
		const show = (event: Event) => {
			const target = event.target instanceof Element ? event.target : null;
			const entry = target?.closest<HTMLElement>(".sn [data-tip]");
			if (!entry || window.innerWidth <= 900) return setTip(null);
			const name = entry.querySelector(".t");
			const toggle = entry.matches("#navt,#subt");
			if (!toggle && name && getComputedStyle(name).display !== "none") return setTip(null);
			const box = entry.getBoundingClientRect();
			setTip({
				text: entry.dataset.tip ?? "",
				left: box.right + 10,
				top: box.top + box.height / 2,
			});
		};
		const focus = (event: Event) =>
			(event.target as Element | null)?.matches?.(":focus-visible")
				? show(event)
				: setTip(null);
		const hide = () => setTip(null);
		document.addEventListener("pointerover", show);
		document.addEventListener("focusin", focus);
		document.addEventListener("click", hide, true);
		return () => {
			document.removeEventListener("pointerover", show);
			document.removeEventListener("focusin", focus);
			document.removeEventListener("click", hide, true);
		};
	}, []);
	return (
		<div
			className="tip"
			aria-hidden="true"
			hidden={!tip}
			style={tip ? { left: tip.left, top: tip.top } : undefined}
		>
			{tip?.text}
		</div>
	);
}
