import { useEffect, useRef } from "react";

/**
 * For the bar of steps of a wizard. The button that opens the next step goes away with its own
 * step; the keyboard then continues at the new step in the bar instead of at the top of the page.
 */
export function useStepFocus<T extends HTMLElement>(step: number) {
	const bar = useRef<T>(null);
	const shown = useRef(step);
	useEffect(() => {
		if (shown.current === step) return;
		shown.current = step;
		// Focus that is somewhere else, such as in the menu, is left alone.
		if (document.activeElement && document.activeElement !== document.body) return;
		bar.current?.querySelector<HTMLElement>("[aria-current=step]")?.focus();
	}, [step]);
	return bar;
}
