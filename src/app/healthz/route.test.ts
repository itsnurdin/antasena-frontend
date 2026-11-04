import { expect, it } from "vitest";
import { GET } from "./route";

it("answers 200 with a fixed body, no redirect and no caching", async () => {
	const response = GET();
	expect(response.status).toBe(200);
	expect(await response.json()).toEqual({ status: "ok" });
	expect(response.headers.get("content-type")).toContain("application/json");
	expect(response.headers.get("cache-control")).toBe("no-store");
});
