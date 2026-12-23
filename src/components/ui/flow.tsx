"use client";

import { Pause, Play } from "lucide-react";
import {
	type CSSProperties,
	createContext,
	type ReactNode,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { type FlowChain, type FlowLink, flowChain } from "@/lib/flow-chain";
import { storedFlag } from "@/lib/stored-flag";

const paused = storedFlag("antasena:flow-paused");
/** Above this many lines only the dashes move; a dot on each would be a swarm. */
const MAX_DOTS = 40;
/** Longer than the pointer takes between two boxes, so the diagram does not flash in the gap. */
const LEAVE_MS = 250;

interface FlowState {
	chain: FlowChain | null;
	/** Whether boxes off the path fade too. Not for the keyboard, whose path stays on. */
	fadeBoxes: boolean;
	dots: boolean;
	hover: (id: string | null) => void;
	focus: (id: string | null) => void;
}
const FlowContext = createContext<FlowState>({
	chain: null,
	fadeBoxes: false,
	dots: false,
	hover: () => {},
	focus: () => {},
});

/**
 * The motion every flow diagram shares: boxes and lines arrive outwards from the one being viewed,
 * light travels in the direction of the data, and pointing at a box shows only its own path.
 */
export function Flow({
	links,
	steps,
	caption,
	children,
}: {
	links: FlowLink[];
	/** How many steps the furthest box is away, so the light starts once everything is there. */
	steps: number;
	caption?: ReactNode;
	children: ReactNode;
}) {
	const still = paused.use();
	// Once paused, Play brings back the light only: the boxes do not arrive a second time.
	const [wasStill, setWasStill] = useState(still);
	if (still && !wasStill) setWasStill(true);
	const [hovered, setHovered] = useState<string | null>(null);
	const [focused, focus] = useState<string | null>(null);
	const leaving = useRef<ReturnType<typeof setTimeout>>(undefined);
	useEffect(() => () => clearTimeout(leaving.current), []);
	const state = useMemo(() => {
		// A box can leave the diagram while it is pointed at, and then says nothing about it.
		const drawn = (id: string | null) =>
			links.some((link) => link.source === id || link.target === id) ? id : null;
		const pointed = drawn(hovered) ?? drawn(focused);
		return {
			chain: pointed === null ? null : flowChain(links, pointed),
			fadeBoxes: drawn(hovered) !== null,
			dots: links.length <= MAX_DOTS,
			hover: (id: string | null) => {
				clearTimeout(leaving.current);
				if (id === null) leaving.current = setTimeout(() => setHovered(null), LEAVE_MS);
				else setHovered(id);
			},
			focus,
		};
	}, [links, hovered, focused]);
	return (
		<FlowContext value={state}>
			<figure
				className="flow flex flex-col gap-1"
				data-still={still || undefined}
				data-resumed={wasStill || undefined}
				style={{ "--flow-steps": steps } as CSSProperties}
			>
				{children}
				<figcaption className="flex flex-wrap items-center gap-x-3 text-xs text-muted">
					{caption}
					{links.length ? (
						<span className="flex items-center gap-3 motion-reduce:hidden">
							<button
								type="button"
								className="link inline-flex min-h-6 items-center gap-1"
								onClick={() => paused.set(!still)}
							>
								{still ? (
									<Play size={12} aria-hidden="true" />
								) : (
									<Pause size={12} aria-hidden="true" />
								)}
								{still ? "Play motion" : "Pause motion"}
							</button>
							{still ? null : "Movement shows direction, not live runs."}
						</span>
					) : null}
				</figcaption>
			</figure>
		</FlowContext>
	);
}

/** Spread on the element around a box. `step` is its distance from the box being viewed. */
export function useFlowBox(id: string, step: number) {
	const { chain, fadeBoxes, hover, focus } = useContext(FlowContext);
	return {
		"data-flow": chain && fadeBoxes ? (chain.nodes.has(id) ? "on" : "off") : undefined,
		style: { "--flow-step": step } as CSSProperties,
		onMouseEnter: () => hover(id),
		onMouseLeave: () => hover(null),
		// Only for the keyboard: a clicked box keeps the focus after the mouse has left.
		onFocus: (event: React.FocusEvent) => {
			if (event.target.matches(":focus-visible")) focus(id);
		},
		onBlur: () => focus(null),
	};
}

/** The name of a line, where names are drawn after all lines so that none crosses them. */
export function FlowName({
	id,
	step,
	children,
}: {
	id: string;
	step: number;
	children: ReactNode;
}) {
	const { chain } = useContext(FlowContext);
	return (
		<g
			className="flow-name"
			data-flow={chain ? (chain.links.has(id) ? "on" : "off") : undefined}
			style={{ "--flow-step": step } as CSSProperties}
		>
			{children}
		</g>
	);
}

/** Its own pace and start for each dot, so that light is always somewhere on the way. */
function dotTiming(id: string, path: string) {
	const at = (path.match(/-?[\d.]+/g) ?? []).map(Number);
	const length = Math.hypot((at.at(-2) ?? 0) - (at[0] ?? 0), (at.at(-1) ?? 0) - (at[1] ?? 0));
	const seconds = Math.min(3.6, Math.max(1.8, length / 90));
	let hash = 0;
	for (const letter of id) hash = (hash * 31 + letter.charCodeAt(0)) % 997;
	return {
		"--flow-pace": `${seconds.toFixed(2)}s`,
		"--flow-shift": `${((hash / 997) * seconds).toFixed(2)}s`,
	};
}

/** A line of a flow diagram. The path must run in the direction of the data. */
export function FlowLine({
	id,
	path,
	step,
	markerEnd,
	children,
}: {
	id: string;
	path: string;
	step: number;
	markerEnd?: string;
	/** The name on the line. */
	children?: ReactNode;
}) {
	const { chain, dots } = useContext(FlowContext);
	return (
		<g
			className="flow-line"
			data-flow={chain ? (chain.links.has(id) ? "on" : "off") : undefined}
			style={{ "--flow-step": step } as CSSProperties}
		>
			<path className="flow-base" d={path} pathLength={1} markerEnd={markerEnd} />
			<path className="flow-dash" d={path} />
			{dots ? (
				<circle
					className="flow-dot"
					r="3.5"
					style={
						{ offsetPath: `path("${path}")`, ...dotTiming(id, path) } as CSSProperties
					}
				/>
			) : null}
			{children}
		</g>
	);
}
