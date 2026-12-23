import { expect, it } from "vitest";
import { cardinalityText, drawable, layoutEntities } from "./entity-layout";
import type { OntologyEntity, OntologyRelationship } from "./metadata-types";

const entity = (id: string) => ({ id, name: id }) as OntologyEntity;
const link = (source: string | null, target: string | null, state = "declared") =>
	({
		id: `${source}>${target}`,
		source_entity: source,
		target_entity: target,
		state,
	}) as OntologyRelationship;

it("draws only declared relationships with both ends present", () => {
	const all = [link("a", "b"), link("a", "b", "unresolved"), link("a", null), link("a", "gone")];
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

it("ends on circular and self relationships", () => {
	const { positions } = layoutEntities(
		[entity("a"), entity("b")],
		[link("a", "b"), link("b", "a"), link("a", "a")],
	);
	expect(positions.size).toBe(2);
	expect(positions.get("a")).not.toEqual(positions.get("b"));
});

it("says a cardinality in words, or nothing when it is not a plain one", () => {
	expect(cardinalityText("many_to_one", "Incident", "Site")).toBe("many Incident to one Site");
	expect(cardinalityText(null, "Incident", "Site")).toBeNull();
	expect(cardinalityText("sometimes", "Incident", "Site")).toBeNull();
});
