export function formatCount(value: number | null | undefined): string {
	if (value === null || value === undefined) return "-";
	return new Intl.NumberFormat("id-ID").format(value);
}

export function formatBytes(value: number | null | undefined): string {
	if (value === null || value === undefined) return "-";
	const units = ["B", "KB", "MB", "GB", "TB"];
	let size = value;
	let unit = 0;
	while (size >= 1024 && unit < units.length - 1) {
		size /= 1024;
		unit += 1;
	}
	return `${unit === 0 ? size : size.toFixed(1)} ${units[unit]}`;
}

const TIMESTAMP_OPTIONS: Intl.DateTimeFormatOptions = {
	day: "2-digit",
	month: "short",
	year: "numeric",
	hour: "2-digit",
	minute: "2-digit",
	second: "2-digit",
	hourCycle: "h23",
	timeZoneName: "short",
};
// Built once: run tables format two cells per row.
const viewerTimestamp = new Intl.DateTimeFormat("en-GB", TIMESTAMP_OPTIONS);

/**
 * A readable timestamp with its timezone, in the viewer's zone unless one is given. A value
 * that does not parse is returned unchanged.
 */
export function formatTimestamp(value: string, timeZone?: string): string {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return value;
	const format = timeZone
		? new Intl.DateTimeFormat("en-GB", { ...TIMESTAMP_OPTIONS, timeZone })
		: viewerTimestamp;
	return format.format(date);
}

/** Time between two timestamps, or null when either is missing, unreadable or out of order. */
export function formatDuration(start: string | null, end: string | null): string | null {
	if (!start || !end) return null;
	const total = Math.round((Date.parse(end) - Date.parse(start)) / 1000);
	if (!Number.isFinite(total) || total < 0) return null;
	const hours = Math.floor(total / 3600);
	const minutes = Math.floor((total % 3600) / 60);
	const seconds = total % 60;
	if (hours) return `${hours}h ${minutes}m`;
	return minutes ? `${minutes}m ${seconds}s` : `${seconds}s`;
}
