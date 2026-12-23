import { expect, it } from "vitest";
import {
	cardinalityText,
	drawable,
	layoutEntities,
	NODE_HEIGHT,
	NODE_WIDTH,
} from "./entity-layout";
import type { OntologyEntity, OntologyRelationship } from "./metadata-types";

const entity = (id: string) => ({ id, name: id }) as OntologyEntity;
const link = (source: string | null, target: string | null, state = "declared") =>
	({
		id: `${source}>${target}`,
		name: `${source}_to_${target}`,
		source_entity: source,
		target_entity: target,
		state,
	}) as OntologyRelationship;

it("draws only declared relationships with both ends present", () => {
	const all = [
		link("a", "b"),
		link("a", "b", "unresolved"),
		link("a", null),
		link("a", "gone"),
		link("a", "a"),
	];
	expect(drawable([entity("a"), entity("b")], all)).toEqual([all[0]]);
});

it("puts every entity right of the ones that point to it, without overlaps", () => {
	const ids = ["site", "incident", "report", "meter"].map(entity);
	const { positions, width, height } = layoutEntities(ids, [
		link("incident", "site"),
		link("report", "incident"),
		link("meter", "site"),
	]);
	const x = (id: string) => positions.get(id)?.x ?? -1;
	expect(x("report")).toBeLessThan(x("incident"));
	expect(x("incident")).toBeLessThan(x("site"));
	expect(x("meter")).toBeLessThan(x("site"));
	expect(new Set([...positions.values()].map((p) => `${p.x},${p.y}`)).size).toBe(4);
	for (const p of positions.values()) {
		expect(p.x).toBeLessThan(width);
		expect(p.y).toBeLessThan(height);
	}
});

/** Points along an "M x y C … L …" path, close enough together to hit anything it crosses. */
function along(path: string): { x: number; y: number }[] {
	const points: { x: number; y: number }[] = [];
	let at = { x: 0, y: 0 };
	for (const [, command, rest] of path.matchAll(/([MCL])([^MCL]*)/g)) {
		const n = (rest.match(/-?[\d.]+/g) ?? []).map(Number);
		const to = { x: n[n.length - 2], y: n[n.length - 1] };
		const [a, b] = command === "C" ? [n.slice(0, 2), n.slice(2, 4)] : [];
		for (let t = 0; command !== "M" && t <= 1; t += 0.02) {
			const u = 1 - t;
			const mix = (p: number, q: number, k: 0 | 1) =>
				a && b
					? u ** 3 * p + 3 * u * u * t * a[k] + 3 * u * t * t * b[k] + t ** 3 * q
					: u * p + t * q;
			points.push({ x: mix(at.x, to.x, 0), y: mix(at.y, to.y, 1) });
		}
		at = to;
	}
	return points;
}

it.each([
	["a shortcut beside a chain", ["a>b", "b>c", "a>c"]],
	["a cycle", ["a>b", "b>c", "c>a"]],
	["two that point at each other", ["a>b", "b>a"]],
	["a long shortcut and a cycle", ["a>b", "b>c", "c>d", "a>d", "d>b", "e>d", "a>e"]],
])("draws %s without a line or a name on another entity", (_name, pairs) => {
	const ids = [...new Set(pairs.flatMap((pair) => pair.split(">")))];
	const links = pairs.map((pair) => link(...(pair.split(">") as [string, string])));
	const { positions, edges, width, height } = layoutEntities(ids.map(entity), links);
	expect(edges).toHaveLength(pairs.length);
	const inside = (p: { x: number; y: number }, padX = 0, padY = 0) =>
		[...positions.values()].some(
			(box) =>
				p.x > box.x + 1 - padX &&
				p.x < box.x + NODE_WIDTH - 1 + padX &&
				p.y > box.y + 1 - padY &&
				p.y < box.y + NODE_HEIGHT - 1 + padY,
		);
	for (const edge of edges) {
		for (const point of along(edge.path)) {
			expect(inside(point), `${edge.id} at ${point.x},${point.y}`).toBe(false);
			expect(point.x > 0 && point.x < width && point.y > 0 && point.y < height).toBe(true);
		}
		expect(inside(edge)).toBe(false);
	}
	// No two names on top of each other.
	expect(new Set(edges.map((edge) => `${edge.x},${edge.y}`)).size).toBe(edges.length);
});

it("stays quick on a large domain", () => {
	const ids = Array.from({ length: 200 }, (_, n) => entity(`e${n}`));
	const links = ids.slice(1).map((e, n) => link(e.id, `e${Math.floor(n / 3)}`));
	const start = performance.now();
	expect(layoutEntities(ids, links).positions.size).toBe(200);
	expect(performance.now() - start).toBeLessThan(1000);
});

it("says a cardinality in words, or nothing when it is not a plain one", () => {
	expect(cardinalityText("many_to_one", "Incident", "Site")).toBe("many Incident to one Site");
	expect(cardinalityText(null, "Incident", "Site")).toBeNull();
	expect(cardinalityText("sometimes", "Incident", "Site")).toBeNull();
});
