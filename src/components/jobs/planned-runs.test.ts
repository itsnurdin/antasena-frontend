import { expect, it } from "vitest";
import { plannedRuns } from "./planned-runs";

const count = (cron: string, from = "2026-12-22", to = "2026-12-28") =>
	plannedRuns(cron, from, to)?.reduce((sum, day) => sum + day.runs, 0) ?? null;

it("counts the runs of a schedule, first and last day included", () => {
	expect(count("0 22 * * *")).toBe(7);
	expect(count("0 */6 * * *")).toBe(28);
	expect(count("*/15 8-9 * * *")).toBe(56);
	// 2026-12-27 is a Sunday, written as 0 or as 7.
	expect(plannedRuns("0 22 * * 0", "2026-12-22", "2026-12-28")).toEqual([
		{ day: "2026-12-27", runs: 1 },
	]);
	expect(count("0 22 * * 7")).toBe(1);
	expect(count("0 22 * * 1-5")).toBe(5);
	expect(count("0 5 1 * *", "2026-11-30", "2026-12-28")).toBe(1);
	// Either one when both a date and a weekday are given.
	expect(count("0 5 25 * 0")).toBe(2);
});

it("counts nothing for a form it does not read", () => {
	for (const cron of ["@daily", "0 22 * * MON", "0 22 L * *", "0 22 * *", "61 * * * *"])
		expect(plannedRuns(cron, "2026-12-22", "2026-12-28")).toBeNull();
});
