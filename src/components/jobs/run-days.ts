import type { JobRun } from "@/lib/types";

export const HEAT_DAYS = 28;

const pad = (value: number) => String(value).padStart(2, "0");

/** A calendar day of the viewer, like every timestamp in the app. */
export function dayOf(date: Date): string {
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(day: string, days: number): string {
	const [year, month, date] = day.split("-").map(Number);
	return dayOf(new Date(year, month - 1, date + days));
}

/** When a run belongs on the calendar: its start, or for a run still waiting its planned time. */
function runTime(run: JobRun): Date | null {
	const date = new Date(run.started_at ?? run.logical_date ?? "");
	return Number.isNaN(date.getTime()) ? null : date;
}

export interface HeatCell {
	day: string;
	/** Success, failed, anything else that ran, or nothing to show. */
	tone: "s" | "f" | "r" | "n";
	title: string;
}

/**
 * One cell per day from the runs that were read, coloured by the last run of that day. A day before
 * the oldest run of an answer that was cut off is "not read", which is not the same as no run.
 */
export function heatCells(runs: JobRun[], today: string, cutOff: boolean): HeatCell[] {
	const days = new Map<string, { time: number; run: JobRun }[]>();
	for (const run of runs) {
		const date = runTime(run);
		if (!date) continue;
		const day = dayOf(date);
		days.set(day, [...(days.get(day) ?? []), { time: date.getTime(), run }]);
	}
	const oldest = [...days.keys()].sort()[0];
	return Array.from({ length: HEAT_DAYS }, (_, index) => {
		const day = addDays(today, index - HEAT_DAYS + 1);
		const ran = days.get(day);
		if (!ran) {
			const unread = cutOff && (!oldest || day < oldest);
			return { day, tone: "n", title: `${day}: ${unread ? "not read" : "no run found"}` };
		}
		const { state } = ran.reduce((a, b) => (b.time > a.time ? b : a)).run;
		const failed = ran.filter(({ run }) => run.state === "failed").length;
		const words = state.replaceAll("_", " ");
		return {
			day,
			tone: state === "success" ? "s" : state === "failed" ? "f" : "r",
			title:
				ran.length === 1
					? `${day}: ${words}`
					: `${day}: ${ran.length} runs, ${failed} failed, last one ${words}`,
		};
	});
}

/** The row in words, for a reader who cannot see the cells. */
export function heatSummary(cells: HeatCell[]): string {
	const count = (tone: HeatCell["tone"]) => cells.filter((cell) => cell.tone === tone).length;
	const [ok, failed, other] = [count("s"), count("f"), count("r")];
	if (!ok && !failed && !other) return `no run found in ${HEAT_DAYS} days`;
	return `${ok} ${ok === 1 ? "day" : "days"} ended in success, ${failed} in failure${other ? `, ${other} other` : ""}`;
}

/** The days of a range on which a run of this job failed. */
export function failedRuns(runs: JobRun[], from: string, to: string): string[] {
	return runs
		.filter((run) => run.state === "failed")
		.flatMap((run) => {
			const date = runTime(run);
			return date ? [dayOf(date)] : [];
		})
		.filter((day) => day >= from && day <= to)
		.sort();
}

/** Whether every run of a range is among those that were read. */
export function covers(runs: JobRun[], from: string, cutOff: boolean): boolean {
	if (!cutOff) return true;
	return runs.some((run) => {
		const date = runTime(run);
		return date !== null && dayOf(date) < from;
	});
}
