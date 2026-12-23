import { storedFlag } from "./stored-flag";

/** One "include examples" choice for every list. Off unless the reader turns it on. */
export const SHOW_EXAMPLES_KEY = "antasena:show-examples";
const flag = storedFlag(SHOW_EXAMPLES_KEY);

export const setShowExamples = flag.set;

export function useShowExamples() {
	return [flag.use(), setShowExamples] as const;
}
