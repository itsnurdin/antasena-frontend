import { expect, it } from "vitest";
import type { OntologyEntity, OntologyRelationship } from "@/lib/metadata-types";
import { ontologyFixture } from "@/test/metadata-fixtures";
import { layoutGraph } from "./graph-layout";

const entity = (id: string): OntologyEntity => ({
	...ontologyFixture.entities[0],
	id,
	name: id.split(".")[1],
	domain: id.split(".")[0],
});
const relation = (source: string, target: string, name = `${source}>${target}`) =>
	({
		...ontologyFixture.relationships[0],
		id: name,
		name,
		source_entity: source,
		target_entity: target,
	}) as OntologyRelationship;

it("puts what a domain points at on the right and leaves out unrelated entities", () => {
	const { boxes, lines, width, height } = layoutGraph(
		"a",
		["a.One", "a.Two", "b.Site", "b.Other"].map(entity),
		[relation("a.One", "b.Site"), relation("a.Two", "b.Site")],
	);
	expect(boxes.map((box) => [box.entity.id, box.x, box.y])).toEqual([
		["a.One", 30, 40],
		["a.Two", 30, 150],
		["b.Site", 430, 40],
	]);
	expect(lines.map((line) => [line.source, line.target])).toEqual([
		["a.One", "b.Site"],
		["a.Two", "b.Site"],
	]);
	expect(lines[0].path).toBe("M220 68C280 68 370 68 430 68");
	expect(lines[0].detail).toBe("Site · many-to-one");
	expect([width, height]).toEqual([660, 260]);
});

it("keeps the names of relations between the same two entities apart", () => {
	const { lines } = layoutGraph("a", ["a.One", "b.Site"].map(entity), [
		relation("a.One", "b.Site", "at_site"),
		relation("a.One", "b.Site", "seen_at_site"),
	]);
	expect(Math.abs(lines[0].label.y - lines[1].label.y)).toBeGreaterThanOrEqual(30);
	expect(lines[0].end.y).not.toBe(lines[1].end.y);
});

it("draws chains and circles in their direction, without a line through a box", () => {
	const { boxes, lines } = layoutGraph("a", ["a.One", "a.Two", "a.Three"].map(entity), [
		relation("a.One", "a.Two"),
		relation("a.Two", "a.Three"),
		relation("a.Three", "a.One"),
	]);
	expect(boxes.map((box) => box.column).sort()).toEqual([0, 1, 2]);
	for (const line of lines) {
		const target = boxes.find((box) => box.entity.id === line.target);
		expect(line.end.x).toBe(target?.x);
	}
});

it("draws the entities of a domain without relations", () => {
	const { boxes, lines, height } = layoutGraph("a", ["a.One", "b.Site"].map(entity), []);
	expect(boxes.map((box) => box.entity.id)).toEqual(["a.One"]);
	expect(lines).toEqual([]);
	expect(height).toBe(150);
});
