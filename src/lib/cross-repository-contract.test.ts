/** Runner may mount both reviewed checkouts; absence is an explicit skipped integration check. */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

const backend = process.env.ANTASENA_BACKEND_CONTRACT_DIR;
it.skipIf(!backend)("all copied operational responses equal the reviewed backend fixtures", () => {
	const local = path.resolve(import.meta.dirname, "../test/contract");
	for (const name of readdirSync(local).filter((name) => name.endsWith(".json"))) {
		expect(readFileSync(path.join(local, name))).toEqual(
			readFileSync(path.join(backend as string, name)),
		);
	}
});
