interface GraphNode {
	name: string;
	detail: string;
}
interface GraphColumn {
	label: string;
	nodes: GraphNode[];
	/** Said in place of a box when there is none. */
	empty?: string;
	focus?: boolean;
}

const W = 146;
const H = 54;
const GAP_X = 20;
const GAP_Y = 16;
const PAD = 12;
const HEAD = 28;

const cut = (text: string, length: number) =>
	text.length > length ? `${text.slice(0, length - 1)}…` : text;
const columnX = (column: number) => PAD + column * (W + GAP_X);

/** Columns of boxes from left to right, each joined to every box of the next column. */
export function TaskGraph({
	columns,
	label = "Task graph",
}: {
	columns: GraphColumn[];
	label?: string;
}) {
	const tall = Math.max(1, ...columns.map((column) => column.nodes.length));
	const stack = (count: number) => count * H + (count - 1) * GAP_Y;
	const width = PAD * 2 + columns.length * W + (columns.length - 1) * GAP_X;
	const height = PAD * 2 + HEAD + stack(tall);
	const boxY = (column: number, row: number) =>
		PAD +
		HEAD +
		(stack(tall) - stack(Math.max(1, columns[column].nodes.length))) / 2 +
		row * (H + GAP_Y);
	const edges = columns.slice(0, -1).flatMap((column, at) =>
		column.nodes.flatMap((from, row) =>
			columns[at + 1].nodes.map((to, next) => {
				const [x1, y1] = [columnX(at) + W, boxY(at, row) + H / 2];
				const [x2, y2] = [columnX(at + 1), boxY(at + 1, next) + H / 2];
				return {
					key: `${at} ${from.name} ${to.name}`,
					path: `M${x1} ${y1}C${x1 + GAP_X / 2} ${y1} ${x2 - GAP_X / 2} ${y2} ${x2} ${y2}`,
					port: { x: x2, y: y2, column: at + 1 },
				};
			}),
		),
	);
	const words = columns
		.map(
			({ label, nodes, empty }) =>
				`${label}: ${nodes.map((node) => node.name).join(", ") || empty}`,
		)
		.join(". ");
	return (
		// biome-ignore lint/a11y/useSemanticElements: a box that scrolls sideways, not a form group.
		<div
			className="gwrap"
			role="group"
			aria-label={`${label}, can be scrolled`}
			// biome-ignore lint/a11y/noNoninteractiveTabindex: a box that scrolls must be reachable.
			tabIndex={0}
		>
			<svg
				className="g block h-auto w-full"
				style={{ minWidth: Math.round(width * 0.8), maxWidth: width }}
				viewBox={`0 0 ${width} ${height}`}
				role="img"
				aria-label={words}
			>
				{edges.map((edge) => (
					<path key={edge.key} className="edge" d={edge.path} />
				))}
				{columns.map((column, at) => (
					<g key={column.label}>
						<text className="lab" x={columnX(at)} y={PAD + 10}>
							{column.label}
						</text>
						{column.nodes.length ? null : (
							<text className="mono" x={columnX(at)} y={boxY(at, 0) + H / 2 + 4}>
								{column.empty}
							</text>
						)}
						{column.nodes.map((node, row) => (
							<g key={node.name}>
								<title>{`${node.name} · ${node.detail}`}</title>
								<rect
									className={`box c${at % 4} ${column.focus ? "f" : ""}`}
									x={columnX(at)}
									y={boxY(at, row)}
									width={W}
									height={H}
								/>
								<text
									x={columnX(at) + 12}
									y={boxY(at, row) + 22}
									style={{ fontWeight: 500 }}
								>
									{cut(node.name, 17)}
								</text>
								<text
									className="mono"
									x={columnX(at) + 12}
									y={boxY(at, row) + 40}
									fill="currentColor"
								>
									{cut(node.detail, 20)}
								</text>
							</g>
						))}
					</g>
				))}
				{edges.map((edge) => (
					<circle
						key={edge.key}
						className={`p${edge.port.column % 4}`}
						cx={edge.port.x}
						cy={edge.port.y}
						r={3}
					/>
				))}
			</svg>
		</div>
	);
}
