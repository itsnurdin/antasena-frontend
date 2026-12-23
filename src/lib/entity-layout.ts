import type { OntologyEntity, OntologyRelationship } from "./metadata-types";

export const NODE_WIDTH = 220;
export const NODE_HEIGHT = 76;
/** Between two columns: room for a relationship name. */
const GAP_X = 170;
const GAP_Y = 24;
/** What a line takes when it passes a column on its way further right. */
const PASS_HEIGHT = 28;
/** Between lines that run back under the boxes, for circular declarations. */
const LANE = 26;
const LABEL_HEIGHT = 15;

/** Relationships between two different, declared entities among `entities`: the only ones drawn. */
export function drawable(
	entities: OntologyEntity[],
	relationships: OntologyRelationship[],
): OntologyRelationship[] {
	const known = new Set(entities.map((entity) => entity.id));
	return relationships.filter(
		(r) =>
			r.state === "declared" &&
			r.source_entity !== null &&
			r.target_entity !== null &&
			r.source_entity !== r.target_entity &&
			known.has(r.source_entity) &&
			known.has(r.target_entity),
	);
}

export interface EntityEdge {
	id: string;
	source: string;
	target: string;
	name: string;
	path: string;
	/** Where the name goes: between columns or under the boxes, never on one. */
	x: number;
	y: number;
}

export interface EntityLayout {
	/** `column` counts from the left, in the direction of the relationships. */
	positions: Map<string, { x: number; y: number; column: number }>;
	edges: EntityEdge[];
	width: number;
	height: number;
}

/** A box, or the free row a line gets in a column it only passes. */
interface Slot {
	key: string;
	height: number;
	from: string[];
}

/** Columns in the direction of the relationships. A circular declaration is cut, so it ends. */
function columnsOf(entities: OntologyEntity[], links: OntologyRelationship[]) {
	const incoming = new Map<string, string[]>();
	for (const r of links) {
		const sources = incoming.get(r.target_entity as string) ?? [];
		sources.push(r.source_entity as string);
		incoming.set(r.target_entity as string, sources);
	}
	const column = new Map<string, number>();
	const visiting = new Set<string>();
	const place = (id: string): number => {
		const done = column.get(id);
		if (done !== undefined) return done;
		visiting.add(id);
		let at = 0;
		for (const source of incoming.get(id) ?? [])
			if (!visiting.has(source)) at = Math.max(at, place(source) + 1);
		visiting.delete(id);
		column.set(id, at);
		return at;
	};
	for (const { id } of entities) place(id);
	return column;
}

/**
 * Entities in columns from left to right in the direction of the relationships, and the lines
 * between them. A line that skips a column has its own free row there, and one that points back
 * runs under everything, so no line or name crosses an entity it does not belong to.
 */
export function layoutEntities(
	entities: OntologyEntity[],
	relationships: OntologyRelationship[],
): EntityLayout {
	const links = drawable(entities, relationships);
	const column = columnsOf(entities, links);
	const at = (id: string | null) => column.get(id ?? "") ?? 0;
	const slots: Slot[][] = Array.from({ length: Math.max(0, ...column.values()) + 1 }, () => []);
	for (const { id } of entities) {
		const from = links.filter((r) => r.target_entity === id && at(r.source_entity) < at(id));
		slots[at(id)].push({
			key: id,
			height: NODE_HEIGHT,
			from: from.map((r) =>
				at(id) - at(r.source_entity) > 1
					? `${r.id}@${at(id) - 1}`
					: (r.source_entity as string),
			),
		});
	}
	for (const r of links)
		for (let c = at(r.source_entity) + 1; c < at(r.target_entity); c++)
			slots[c].push({
				key: `${r.id}@${c}`,
				height: PASS_HEIGHT,
				from: [
					c - 1 === at(r.source_entity)
						? (r.source_entity as string)
						: `${r.id}@${c - 1}`,
				],
			});

	const backward = links.filter((r) => at(r.target_entity) <= at(r.source_entity));
	// A line that points back swings out beside the first and last columns.
	const margin = backward.length ? 52 : 20;
	const left = (c: number) => margin + c * (NODE_WIDTH + GAP_X);
	const size = (list: Slot[]) =>
		list.reduce((sum, slot) => sum + slot.height + GAP_Y, 0) - (list.length ? GAP_Y : 0);
	const tallest = Math.max(NODE_HEIGHT, ...slots.map(size));
	const middle = new Map<string, number>();
	for (const list of slots) {
		// Close to where its lines come from, which keeps crossings down.
		const pull = (slot: Slot) => {
			const known = slot.from.flatMap((key) => middle.get(key) ?? []);
			return known.length
				? known.reduce((sum, y) => sum + y, 0) / known.length
				: Number.POSITIVE_INFINITY;
		};
		const pulls = new Map(list.map((slot) => [slot, pull(slot)]));
		list.sort((a, b) => {
			const [p, q] = [pulls.get(a) as number, pulls.get(b) as number];
			return p === q ? 0 : p - q;
		});
		let y = 20 + (tallest - size(list)) / 2;
		for (const slot of list) {
			middle.set(slot.key, y + slot.height / 2);
			y += slot.height + GAP_Y;
		}
	}
	const y = (key: string | null) => middle.get(key ?? "") ?? 0;

	const pairs = new Map<string, OntologyRelationship[]>();
	for (const r of links) {
		const pair = `${r.source_entity}>${r.target_entity}`;
		pairs.set(pair, [...(pairs.get(pair) ?? []), r]);
	}
	const labels: { x: number; y: number }[] = [];
	const free = (x: number, wanted: number) => {
		let top = wanted;
		while (labels.some((l) => l.x === x && Math.abs(l.y - top) < LABEL_HEIGHT))
			top += LABEL_HEIGHT;
		labels.push({ x, y: top });
		return top;
	};
	const edges = links.map((r): EntityEdge => {
		// Several relationships between the same two entities run side by side.
		const same = pairs.get(`${r.source_entity}>${r.target_entity}`) as OntologyRelationship[];
		const spread = Math.min(16, 60 / same.length);
		const shift = (same.indexOf(r) - (same.length - 1) / 2) * spread;
		const [from, to] = [at(r.source_entity), at(r.target_entity)];
		const start = { x: left(from) + NODE_WIDTH, y: y(r.source_entity) + shift };
		const end = { x: left(to), y: y(r.target_entity) + shift };
		const ends = {
			id: r.id,
			source: r.source_entity as string,
			target: r.target_entity as string,
		};
		const lane = backward.indexOf(r);
		if (lane >= 0) {
			const under = 20 + tallest + LANE * (lane + 1);
			const x = (start.x + end.x) / 2;
			return {
				...ends,
				name: r.name,
				path: `M ${start.x} ${start.y} C ${start.x + 50} ${start.y}, ${start.x + 50} ${under}, ${start.x} ${under} L ${end.x} ${under} C ${end.x - 50} ${under}, ${end.x - 50} ${end.y}, ${end.x} ${end.y}`,
				x,
				y: under - 5,
			};
		}
		let path = `M ${start.x} ${start.y}`;
		let last = start;
		let first = end;
		for (let c = from + 1; c <= to; c++) {
			const next = c === to ? end : { x: left(c), y: y(`${r.id}@${c}`) };
			if (c === from + 1) first = next;
			path += ` C ${last.x + 70} ${last.y}, ${next.x - 70} ${next.y}, ${next.x} ${next.y}`;
			if (c < to) {
				path += ` L ${next.x + NODE_WIDTH} ${next.y}`;
				last = { x: next.x + NODE_WIDTH, y: next.y };
			}
		}
		const x = (start.x + first.x) / 2;
		return { ...ends, name: r.name, path, x, y: free(x, (start.y + first.y) / 2 - 5) };
	});

	const positions = new Map(
		entities.map(({ id }) => [
			id,
			{ x: left(at(id)), y: y(id) - NODE_HEIGHT / 2, column: at(id) },
		]),
	);
	return {
		positions,
		edges,
		width: left(slots.length - 1) + NODE_WIDTH + margin,
		height:
			Math.max(20 + tallest + LANE * backward.length, ...labels.map((label) => label.y)) + 20,
	};
}

/** `many_to_one` between Incident and Site: "many Incident to one Site". */
export function cardinalityText(
	cardinality: string | null,
	source: string,
	target: string,
): string | null {
	const parts = cardinality?.split("_to_");
	return parts?.length === 2 ? `${parts[0]} ${source} to ${parts[1]} ${target}` : null;
}
