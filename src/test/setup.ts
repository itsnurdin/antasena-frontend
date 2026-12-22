import { Storage } from "happy-dom";
import { afterEach } from "vitest";

// Node 26 exposes its own Web Storage without a backing file. Browser tests must
// use happy-dom's in-memory storage, independent of the Node version or host disk.
for (const name of ["localStorage", "sessionStorage"] as const) {
	Object.defineProperty(globalThis, name, {
		configurable: true,
		value: new Storage(),
	});
}

// Filters are kept in the address; no test may inherit another one's.
afterEach(() => window.history.replaceState(null, "", "/"));
