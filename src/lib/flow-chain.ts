export interface FlowLink {
	id: string;
	source: string;
	target: string;
}

export interface FlowChain {
	nodes: Set<string>;
	links: Set<string>;
}

/** Everything that leads to `id` and everything that follows from it, but not their other branches. */
export function flowChain(links: FlowLink[], id: string): FlowChain {
	const chain: FlowChain = { nodes: new Set([id]), links: new Set() };
	for (const [near, far] of [
		["target", "source"],
		["source", "target"],
	] as const) {
		const seen = new Set([id]);
		// A Set grows while it is walked, so this reaches every level and ends on a circle.
		for (const at of seen)
			for (const link of links)
				if (link[near] === at) {
					chain.links.add(link.id);
					chain.nodes.add(link[far]);
					seen.add(link[far]);
				}
	}
	return chain;
}
