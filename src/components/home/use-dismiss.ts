import { useEffect, useRef } from "react";

/** A `<details>` used as a pop-out: a click elsewhere or Escape closes it. */
export function useDismiss() {
	const box = useRef<HTMLDetailsElement>(null);
	useEffect(() => {
		const down = (event: PointerEvent) => {
			const node = box.current;
			if (node?.open && !node.contains(event.target as Node)) node.open = false;
		};
		const key = (event: KeyboardEvent) => {
			const node = box.current;
			if (event.key !== "Escape" || !node?.open) return;
			event.stopImmediatePropagation();
			node.open = false;
			node.querySelector("summary")?.focus();
		};
		document.addEventListener("pointerdown", down);
		document.addEventListener("keydown", key, true);
		return () => {
			document.removeEventListener("pointerdown", down);
			document.removeEventListener("keydown", key, true);
		};
	}, []);
	return box;
}
