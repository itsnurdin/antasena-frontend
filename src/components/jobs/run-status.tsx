import { Tag } from "@/components/catalog/badges";
import { formatTimestamp } from "@/lib/format";

const TONES = { success: "ok", failed: "bad", running: "info", up_for_retry: "warn" } as const;

/** The state Airflow reported, coloured only for the states with a plain meaning. */
export function RunStatus({ state }: { state: string }) {
	return (
		<Tag tone={TONES[state as keyof typeof TONES] ?? "neutral"}>
			{state.replaceAll("_", " ")}
		</Tag>
	);
}

export function Timestamp({ value, empty = "—" }: { value: string | null; empty?: string }) {
	if (!value) return empty;
	return (
		<time dateTime={value} title={value}>
			{formatTimestamp(value)}
		</time>
	);
}
