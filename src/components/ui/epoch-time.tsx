import { formatTimestamp } from "@/lib/format";

/** The backend counts some times in seconds since 1970. */
export function EpochTime({ seconds }: { seconds: number }) {
	const date = new Date(seconds * 1000);
	if (Number.isNaN(date.getTime())) return "—";
	const iso = date.toISOString();
	return (
		<time dateTime={iso} title={iso}>
			{formatTimestamp(iso)}
		</time>
	);
}
