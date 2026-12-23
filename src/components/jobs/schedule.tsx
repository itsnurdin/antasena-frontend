import { describeCron } from "@/lib/cron";

/** The schedule in words with the declared expression under it, or the expression alone. */
export function Schedule({ interval }: { interval: string | null }) {
	if (!interval) return "Manual";
	const words = describeCron(interval);
	if (!words) return <span className="font-mono">{interval}</span>;
	return (
		<>
			<span className="block">{words}</span>
			<span className="block font-mono text-xs text-muted">{interval}</span>
		</>
	);
}
