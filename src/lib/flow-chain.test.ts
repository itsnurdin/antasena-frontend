import { expect, it } from "vitest";
import { flowChain } from "./flow-chain";

const link = (source: string, target: string) => ({ id: `${source}>${target}`, source, target });

it("follows both directions but not the side branches", () => {
	const links = [link("raw", "mid"), link("raw", "other"), link("mid", "end"), link("x", "end")];
	const chain = flowChain(links, "mid");
	expect([...chain.nodes].sort()).toEqual(["end", "mid", "raw"]);
	expect([...chain.links].sort()).toEqual(["mid>end", "raw>mid"]);
});

it("ends on a circle and on a box without lines", () => {
	expect(flowChain([link("a", "b"), link("b", "a")], "a").links.size).toBe(2);
	expect([...flowChain([link("a", "b")], "z").nodes]).toEqual(["z"]);
});
