import { expect, it } from "vitest";
import { devApiRewrites } from "./dev-proxy";

it("proxies /api to the backend in development only, so the browser stays on one origin", () => {
	expect(devApiRewrites("http://localhost:18000", true)).toEqual([
		{ source: "/api/:path*", destination: "http://localhost:18000/api/:path*" },
	]);
	expect(devApiRewrites("http://localhost:18000/", true)[0].destination).toBe(
		"http://localhost:18000/api/:path*",
	);
});

it("does nothing in a production build, when unset, or for anything that is not an http(s) URL", () => {
	expect(devApiRewrites("http://localhost:18000", false)).toEqual([]);
	expect(devApiRewrites(undefined, true)).toEqual([]);
	expect(devApiRewrites("", true)).toEqual([]);
	expect(devApiRewrites("javascript:alert(1)", true)).toEqual([]);
	expect(devApiRewrites("not a url", true)).toEqual([]);
});
