import { describe, expect, it } from "vitest";
import type { JobRun } from "@/lib/types";
import { covers, dayOf, failedRuns, heatCells, heatSummary } from "./run-days";

const run = (local: Date, state = "success"): JobRun => ({
	run_id: local.toISOString(),
	state,
	run_type: "scheduled",
	logical_date: null,
	started_at: local.toISOString(),
	ended_at: null,
});
const today = "2026-12-28";
const cell = (cells: ReturnType<typeof heatCells>, day: string) =>
	cells.find((item) => item.day === day);

describe("heatCells", () => {
	it("puts a run on the viewer's own day and ends today", () => {
		// Just after midnight here is the day before in UTC, east of Greenwich.
		const early = new Date(2026, 11, 28, 0, 5);
		const late = new Date(2026, 11, 26, 23, 55);
		const cells = heatCells([run(early), run(late, "failed")], today, false);
		expect(cells).toHaveLength(28);
		expect(cells[0].day).toBe("2026-12-01");
		expect(cells.at(-1)).toMatchObject({ day: today, tone: "s" });
		expect(cell(cells, "2026-12-26")?.tone).toBe("f");
		expect(heatSummary(cells)).toBe("1 day ended in success, 1 in failure");
	});

	it("never says a day had no schedule, and marks days that were not read", () => {
		const runs = [run(new Date(2026, 11, 20, 5))];
		expect(cell(heatCells(runs, today, false), "2026-12-10")?.title).toBe(
			"2026-12-10: no run found",
		);
		const cut = heatCells(runs, today, true);
		expect(cell(cut, "2026-12-10")?.title).toBe("2026-12-10: not read");
		expect(cell(cut, "2026-12-21")?.title).toBe("2026-12-21: no run found");
	});

	it("colours a day by its last run and counts the failures of that day", () => {
		const cells = heatCells(
			[run(new Date(2026, 11, 27, 12)), run(new Date(2026, 11, 27, 6), "failed")],
			today,
			false,
		);
		expect(cell(cells, "2026-12-27")).toMatchObject({
			tone: "s",
			title: "2026-12-27: 2 runs, 1 failed, last one success",
		});
	});
});

it("knows whether the runs that were read cover a range", () => {
	const runs = [run(new Date(2026, 11, 20, 5), "failed"), run(new Date(2026, 11, 25, 5))];
	expect(failedRuns(runs, "2026-12-19", today)).toEqual(["2026-12-20"]);
	expect(covers(runs, "2026-12-01", false)).toBe(true);
	expect(covers(runs, "2026-12-01", true)).toBe(false);
	expect(covers(runs, "2026-12-22", true)).toBe(true);
	expect(dayOf(new Date(2026, 0, 5))).toBe("2026-01-05");
});
