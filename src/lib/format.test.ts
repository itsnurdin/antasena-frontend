import { expect, it } from "vitest";
import { formatDuration, formatTimestamp } from "./format";

it("formats a timestamp in English with its timezone and no microseconds", () => {
	const text = formatTimestamp("2026-11-16T03:22:50.826545Z", "UTC");
	expect(text).toBe("16 Nov 2026, 03:22:50 UTC");
});

it("names the zone when no timezone is given", () => {
	expect(formatTimestamp("2026-11-16T03:22:50Z")).toMatch(/\d{2}:\d{2}:\d{2} \S+$/);
});

it("returns input that is not a timestamp unchanged", () => {
	expect(formatTimestamp("not a time")).toBe("not a time");
	expect(formatTimestamp("")).toBe("");
});

it("measures a run only between two valid, ordered timestamps", () => {
	const at = (time: string) => `2026-11-16T${time}Z`;
	expect(formatDuration(at("03:00:00"), at("03:00:42"))).toBe("42s");
	expect(formatDuration(at("03:00:00"), at("03:02:05"))).toBe("2m 5s");
	expect(formatDuration(at("03:00:00"), at("05:10:59"))).toBe("2h 10m");
	expect(formatDuration(at("03:00:00"), null)).toBeNull();
	expect(formatDuration(at("03:00:00"), at("02:00:00"))).toBeNull();
	expect(formatDuration("soon", at("02:00:00"))).toBeNull();
});
