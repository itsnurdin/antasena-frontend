/** The values a cron field allows, or null for a form this does not read (names, `L`, `#`, …). */
function values(field: string, min: number, max: number): Set<number> | null {
	const allowed = new Set<number>();
	for (const part of field.split(",")) {
		const match = /^(?:\*|(\d{1,2})(?:-(\d{1,2}))?)(?:\/(\d{1,2}))?$/.exec(part);
		if (!match) return null;
		const [, low, high, step] = match;
		const every = step === undefined ? 1 : Number(step);
		const from = low === undefined ? min : Number(low);
		const to =
			high !== undefined ? Number(high) : low === undefined || step ? max : Number(low);
		if (every < 1 || from < min || to > max || from > to) return null;
		for (let value = from; value <= to; value += every) allowed.add(value);
	}
	return allowed;
}

/**
 * The days on which a five-field cron plans runs, first and last day included, with the number of
 * runs that day. Days are those of the schedule itself, whose timezone the spec does not state.
 * Null when the expression has a form that is not read here: then nothing is counted.
 */
export function plannedRuns(
	cron: string,
	from: string,
	to: string,
): { day: string; runs: number }[] | null {
	const fields = cron.trim().split(/\s+/);
	if (fields.length !== 5) return null;
	const minutes = values(fields[0], 0, 59);
	const hours = values(fields[1], 0, 23);
	const dates = values(fields[2], 1, 31);
	const months = values(fields[3], 1, 12);
	const weekdays = values(fields[4], 0, 7);
	if (!minutes || !hours || !dates || !months || !weekdays) return null;
	const anyDate = fields[2].startsWith("*");
	const anyWeekday = fields[4].startsWith("*");
	const planned: { day: string; runs: number }[] = [];
	const end = Date.parse(`${to}T00:00:00Z`);
	for (let at = Date.parse(`${from}T00:00:00Z`); at <= end; at += 86_400_000) {
		const day = new Date(at);
		if (!months.has(day.getUTCMonth() + 1)) continue;
		const onDate = dates.has(day.getUTCDate());
		const onWeekday =
			weekdays.has(day.getUTCDay()) || (day.getUTCDay() === 0 && weekdays.has(7));
		// Cron runs on either one when both are given.
		if (anyDate || anyWeekday ? onDate && onWeekday : onDate || onWeekday)
			planned.push({
				day: day.toISOString().slice(0, 10),
				runs: minutes.size * hours.size,
			});
	}
	return planned;
}
