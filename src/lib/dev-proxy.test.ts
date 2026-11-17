import { expect, it } from "vitest";
import { devApiRewrites, localApiRewrites } from "./dev-proxy";

it("proxies /api to the backend in development only, so the browser stays on one origin", () => {
	expect(devApiRewrites("http://localhost:18000", true)).toEqual([
		{ source: "/api/:path*", destination: "http://localhost:18000/api/:path*" },
	]);
	expect(devApiRewrites("http://localhost:18000/", true)[0].destination).toBe(
		"http://localhost:18000/api/:path*",
	);
});

it("keeps local standalone requests on one origin and leaves releases without a proxy", () => {
	expect(localApiRewrites(undefined)).toEqual([]);
	expect(localApiRewrites("")).toEqual([]);
	expect(localApiRewrites("http://api:8000")).toEqual([
		{ source: "/api/:path*", destination: "http://api:8000/api/:path*" },
	]);
	expect(localApiRewrites("http://127.0.0.1:18000")[0].destination).toBe(
		"http://127.0.0.1:18000/api/:path*",
	);
});

it("rejects remote or credential-bearing local build targets without echoing them", () => {
	for (const target of [
		"https://production.example.test",
		"http://api:8000/path",
		"http://api:8000?token=secret",
		"http://user:secret@api:8000",
		"http://api:8000#fragment",
		"invalid",
	]) {
		expect(() => localApiRewrites(target)).toThrow(
			"ANTASENA_LOCAL_API_PROXY requires a local HTTP origin",
		);
	}
});

it("does nothing in a production build, when unset, or for anything that is not an http(s) URL", () => {
	expect(devApiRewrites("http://localhost:18000", false)).toEqual([]);
	expect(devApiRewrites(undefined, true)).toEqual([]);
	expect(devApiRewrites("", true)).toEqual([]);
	expect(devApiRewrites("javascript:alert(1)", true)).toEqual([]);
	expect(devApiRewrites("not a url", true)).toEqual([]);
});
