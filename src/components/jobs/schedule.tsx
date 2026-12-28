import { describeCron } from "@/lib/cron";

/** The schedule in words, or the expression itself when it is not a plain one. */
export function scheduleText(interval: string | null): string {
	return interval ? (describeCron(interval) ?? interval) : "Manual";
}

/** The declared expression stays in the tooltip, and is always written out on the Spec tab. */
export function Schedule({ interval }: { interval: string | null }) {
	return <span title={interval ?? undefined}>{scheduleText(interval)}</span>;
}
