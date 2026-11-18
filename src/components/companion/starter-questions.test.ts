import { expect, it } from "vitest";
import { GENERAL_STARTERS, startersFor } from "./starter-questions";

it("matches the page by whole path segment", () => {
	expect(startersFor("/jobs")).toContain("Why do I see no run history?");
	expect(startersFor("/jobs/new")).toContain("How is a job change approved?");
	expect(startersFor("/contracts/facility_silver.x")).toContain("Did the quality checks pass?");
	expect(startersFor("/access/roles")).toContain("What does each permission allow?");
	expect(startersFor("/catalog")).toContain("How is lineage built?");
});
it("falls back to the general list for other, similar or missing paths", () => {
	expect(startersFor("/jobsearch")).toBe(GENERAL_STARTERS);
	expect(startersFor("/home")).toBe(GENERAL_STARTERS);
	expect(startersFor(null)).toBe(GENERAL_STARTERS);
});
