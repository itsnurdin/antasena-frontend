import type { OntologyEntity, OntologyRelationship } from "./metadata-types";

export const NODE_WIDTH = 220;
export const NODE_HEIGHT = 76;
/** Between two columns: room for a relationship name. */
const GAP_X = 170;
const GAP_Y = 24;
const MARGIN = 20;

/** Relationships whose two ends are declared and among `entities`: the only ones drawn. */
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
			known.has(r.source_entity) &&
			known.has(r.target_entity),
	);
}

export interface EntityLayout {
	positions: Map<string, { x: number; y: number }>;
	width: number;
	height: number;
}

/**
 * Columns from left to right in the direction of the relationships, each centred on the tallest.
 * An entity without a relationship sits in the first column. A circular declaration is cut where
 * it would point back, so the layout always ends.
 */
export function layoutEntities(
	entities: OntologyEntity[],
	relationships: OntologyRelationship[],
): EntityLayout {
	const incoming = new Map<string, string[]>();
	for (const r of drawable(entities, relationships)) {
		if (r.source_entity === r.target_entity) continue;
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
	const columns: string[][] = [];
	for (const { id } of entities) {
		const at = place(id);
		columns[at] = [...(columns[at] ?? []), id];
	}
	const tallest = Math.max(1, ...columns.map((ids) => ids?.length ?? 0));
	const step = NODE_HEIGHT + GAP_Y;
	const positions = new Map<string, { x: number; y: number }>();
	columns.forEach((ids, index) => {
		const offset = ((tallest - ids.length) * step) / 2;
		ids.forEach((id, row) => {
			positions.set(id, {
				x: MARGIN + index * (NODE_WIDTH + GAP_X),
				y: MARGIN + offset + row * step,
			});
		});
	});
	return {
		positions,
		width: 2 * MARGIN + columns.length * NODE_WIDTH + Math.max(0, columns.length - 1) * GAP_X,
		height: 2 * MARGIN + tallest * step - GAP_Y,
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
