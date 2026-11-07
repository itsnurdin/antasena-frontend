import { expect, it } from "vitest";
import { buildWorkers, runnerOrigin } from "./runner-config";

it("requires a supplied origin and canonicalizes its trailing slash", () => {
	expect(runnerOrigin(undefined)).toBeUndefined();
	expect(runnerOrigin("https://review.example.invalid/")).toBe("https://review.example.invalid");
});

it.each([
	"https://review.example.invalid/api",
	"https://user:sentinel-secret@review.example.invalid/",
	"https://review.example.invalid/?token=sentinel-secret",
	"https://review.example.invalid/#sentinel-secret",
	"not-a-url-sentinel-secret",
	"file:///tmp/example",
])("refuses a non-origin runner setting without echoing its value", (raw) => {
	expect(() => runnerOrigin(raw)).toThrow(
		/^ANTASENA_E2E_BASE_URL requires a credential-free HTTP\(S\) origin$/,
	);
});

it("bounds build worker configuration to explicit integers", () => {
	expect(buildWorkers(undefined)).toBe(1);
	expect(buildWorkers("4")).toBe(4);
	for (const raw of ["0", "9", "1.5", "Infinity", "sentinel-secret"])
		expect(() => buildWorkers(raw)).toThrow(
			/^ANTASENA_BUILD_CPUS requires an integer from 1 through 8$/,
		);
});
