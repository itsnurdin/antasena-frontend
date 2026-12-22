import { expect, it } from "vitest";
import { formatTimestamp } from "./format";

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
