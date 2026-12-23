import { expect, it } from "vitest";
import { describeCron } from "./cron";

it.each([
	["0 22 * * 0", "Sundays at 22:00"],
	["0 22 * * 7", "Sundays at 22:00"],
	["0 7 * * *", "Daily at 07:00"],
	["15 4 * * *", "Daily at 04:15"],
	["*/30 * * * *", "Every 30 minutes"],
	["5 * * * *", "Hourly at :05"],
	["0 2 16 * *", "Monthly on day 16 at 02:00"],
	["0 6 * * 1-5", "Weekdays at 06:00"],
	["0 6 * * 1,4", "Mondays, Thursdays at 06:00"],
])("says %s in words", (expression, words) => {
	expect(describeCron(expression)).toBe(words);
});

it.each([
	null,
	undefined,
	"",
	"@daily",
	"0 22 * *",
	"0 22 1 * 1",
	"0 22 * 1 *",
	"*/25 * * * *",
	"*/0 * * * *",
	"0 */6 * * *",
	"61 2 * * *",
	"0 24 * * *",
	"0 2 0 * *",
	"0 2 * * 9",
	"0 2 * * MON",
])("does not guess at %s", (expression) => {
	expect(describeCron(expression)).toBeNull();
});
