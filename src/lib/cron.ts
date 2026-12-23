const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function whole(field: string, max: number): number | null {
	if (!/^\d{1,2}$/.test(field)) return null;
	const value = Number(field);
	return value <= max ? value : null;
}

/**
 * A five-field cron expression in words, or null when it is not one of the plain shapes below. The
 * caller always shows the expression too. No timezone is stated, because the spec states none.
 */
export function describeCron(expression: string | null | undefined): string | null {
	const fields = expression?.trim().split(/\s+/) ?? [];
	if (fields.length !== 5) return null;
	const [minute, hour, day, month, weekday] = fields;
	if (month !== "*") return null;

	const everyDay = day === "*" && weekday === "*";
	const step = /^\*\/(\d{1,2})$/.exec(minute);
	if (step) {
		const size = Number(step[1]);
		// `*/25` restarts each hour, so only a divisor of 60 is really "every n minutes".
		if (hour !== "*" || !everyDay || size < 2 || 60 % size !== 0) return null;
		return `Every ${size} minutes`;
	}

	const m = whole(minute, 59);
	if (m === null) return null;
	const mm = String(m).padStart(2, "0");
	if (hour === "*") return everyDay ? `Hourly at :${mm}` : null;
	const h = whole(hour, 23);
	if (h === null) return null;
	const at = `at ${String(h).padStart(2, "0")}:${mm}`;

	if (everyDay) return `Daily ${at}`;
	if (weekday === "*") {
		const date = whole(day, 31);
		return date ? `Monthly on day ${date} ${at}` : null;
	}
	if (day !== "*") return null;
	if (weekday === "1-5") return `Weekdays ${at}`;
	const names = weekday.split(",").map((part) => {
		const index = whole(part, 7);
		return index === null ? null : DAYS[index % 7];
	});
	if (names.includes(null)) return null;
	return `${names.map((name) => `${name}s`).join(", ")} ${at}`;
}
