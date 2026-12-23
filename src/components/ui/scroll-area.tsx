"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";

/**
 * A box that scrolls on its own (wide table, code). While its content does not fit it is a named
 * tab stop, so the arrow keys can scroll it; when everything fits it is no stop at all.
 */
export function ScrollArea({
	label,
	as: Box = "div",
	className = "",
	children,
}: {
	label: string;
	as?: "div" | "pre";
	className?: string;
	children: ReactNode;
}) {
	const box = useRef<HTMLDivElement & HTMLPreElement>(null);
	const [scrolls, setScrolls] = useState(false);
	useEffect(() => {
		const node = box.current;
		if (!node) return;
		const measure = () =>
			setScrolls(
				node.scrollWidth > node.clientWidth + 1 ||
					node.scrollHeight > node.clientHeight + 1,
			);
		measure();
		if (typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(measure);
		observer.observe(node);
		if (node.firstElementChild) observer.observe(node.firstElementChild);
		return () => observer.disconnect();
	}, []);
	return (
		<Box
			ref={box}
			className={`overflow-auto ${className}`}
			{...(scrolls ? { role: "region", "aria-label": label, tabIndex: 0 } : {})}
		>
			{children}
		</Box>
	);
}
