import { drawable, layoutEntities, NODE_HEIGHT, NODE_WIDTH } from "@/lib/entity-layout";
import type { OntologyEntity, OntologyRelationship } from "@/lib/metadata-types";

/** Between the end of a relationship name and the box it points at. */
const NAME_LENGTH = 30;
const NAME_HEIGHT = 30;

export interface GraphBox {
	entity: OntologyEntity;
	x: number;
	y: number;
	column: number;
}

export interface GraphLine {
	id: string;
	source: string;
	target: string;
	/** Runs in the direction of the relationship. */
	path: string;
	/** The point of the arrow, which always enters a box from its left. */
	end: { x: number; y: number };
	/** The two lines of its name. */
	name: string;
	detail: string;
	label: { x: number; y: number };
}

export interface GraphLayout {
	boxes: GraphBox[];
	lines: GraphLine[];
	box: { width: number; height: number };
	width: number;
	height: number;
}

const cut = (text: string) =>
	text.length > NAME_LENGTH ? `${text.slice(0, NAME_LENGTH - 1)}…` : text;

/** `many_to_one` as `many-to-one`. */
export function cardinalityName(cardinality: string | null): string | null {
	return cardinality?.replaceAll("_", "-") ?? null;
}

/**
 * The entities of one domain and the ones of other domains they point at. When every
 * relationship starts at an entity nothing points at, that is two columns; longer chains and
 * circles take the general layout, which keeps lines and names off the boxes.
 */
export function layoutGraph(
	domain: string,
	entities: OntologyEntity[],
	relationships: OntologyRelationship[],
): GraphLayout {
	const links = drawable(entities, relationships);
	const linked = new Set(links.flatMap((r) => [r.source_entity, r.target_entity]));
	const shown = entities.filter((e) => e.domain === domain || linked.has(e.id));
	const names = new Map(shown.map((e) => [e.id, e.name]));
	const texts = (r: OntologyRelationship) => ({
		id: r.id,
		source: r.source_entity as string,
		target: r.target_entity as string,
		name: cut(r.name),
		detail: cut(
			[names.get(r.target_entity as string), cardinalityName(r.cardinality)]
				.filter(Boolean)
				.join(" · "),
		),
	});

	const general = layoutEntities(shown, links);
	const column = (id: string | null) => general.positions.get(id ?? "")?.column ?? 0;
	const twoColumns = links.every(
		(r) => column(r.source_entity) === 0 && column(r.target_entity) === 1,
	);
	if (!twoColumns)
		return {
			box: { width: NODE_WIDTH, height: NODE_HEIGHT },
			width: general.width,
			height: general.height,
			boxes: shown.flatMap((entity) => {
				const at = general.positions.get(entity.id);
				return at ? [{ entity, ...at }] : [];
			}),
			lines: links.flatMap((r) => {
				const edge = general.edges.find((item) => item.id === r.id);
				const end = edge?.path.match(/(-?[\d.]+) (-?[\d.]+)$/);
				if (!edge || !end) return [];
				return [
					{
						...texts(r),
						path: edge.path,
						end: { x: Number(end[1]), y: Number(end[2]) },
						label: { x: edge.x - 60, y: edge.y - 10 },
					},
				];
			}),
		};

	const box = { width: 190, height: 56 };
	const rows = [0, 0];
	const boxes = shown.map((entity): GraphBox => {
		const at = column(entity.id);
		return { entity, column: at, x: at ? 430 : 30, y: 40 + rows[at]++ * 110 };
	});
	const place = new Map(boxes.map((item) => [item.entity.id, item]));
	const taken: number[] = [];
	const lines = links.map((r): GraphLine => {
		const from = place.get(r.source_entity as string) as GraphBox;
		const to = place.get(r.target_entity as string) as GraphBox;
		// Several relationships between the same two entities run side by side.
		const same = links.filter(
			(o) => o.source_entity === r.source_entity && o.target_entity === r.target_entity,
		);
		const shift = (same.indexOf(r) - (same.length - 1) / 2) * Math.min(14, 40 / same.length);
		const [sx, sy] = [from.x + box.width, from.y + box.height / 2 + shift];
		const [ex, ey] = [to.x, to.y + box.height / 2 + shift];
		// Two names never share a place.
		let y = (sy + ey) / 2 - 6;
		while (taken.some((other) => Math.abs(other - y) < NAME_HEIGHT)) y += NAME_HEIGHT;
		taken.push(y);
		return {
			...texts(r),
			path: `M${sx} ${sy}C${sx + 60} ${sy} ${ex - 60} ${ey} ${ex} ${ey}`,
			end: { x: ex, y: ey },
			label: { x: (sx + ex) / 2 - 60, y },
		};
	});
	const own = shown.filter((entity) => entity.domain === domain).length;
	return {
		boxes,
		lines,
		box,
		width: 660,
		height: Math.max(
			Math.max(own, shown.length - own, 1) * 110 + 40,
			...taken.map((y) => y + NAME_HEIGHT),
		),
	};
}
