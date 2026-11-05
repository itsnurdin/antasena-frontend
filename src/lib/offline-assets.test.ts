import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import sources from "../fonts/SOURCES.json";

it("uses licensed, integrity-pinned local WOFF2 files instead of Google build fetches", () => {
	const root = path.resolve(import.meta.dirname, "..");
	const layout = readFileSync(path.join(root, "app/layout.tsx"), "utf8");
	expect(layout).toContain("next/font/local");
	expect(layout).not.toContain("next/font/google");
	for (const source of sources) {
		const font = readFileSync(path.join(root, "fonts", `${source.font}.woff2`));
		expect(font.subarray(0, 4).toString()).toBe("wOF2");
		expect(createHash("sha256").update(font).digest("hex")).toBe(source.sha256);
		expect(readFileSync(path.join(root, "fonts", `${source.font}-OFL.txt`), "utf8")).toContain(
			"SIL OPEN FONT LICENSE",
		);
	}
});
