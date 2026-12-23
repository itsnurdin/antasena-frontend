"use client";

import { Pause, Play } from "lucide-react";
import {
	type CSSProperties,
	createContext,
	type ReactNode,
	useContext,
	useMemo,
	useState,
} from "react";
import { type FlowChain, type FlowLink, flowChain } from "@/lib/flow-chain";
import { storedFlag } from "@/lib/stored-flag";

const paused = storedFlag("antasena:flow-paused");
/** Above this many lines only the dashes move; a dot on each would be a swarm. */
const MAX_DOTS = 40;

interface FlowState {
	chain: FlowChain | null;
	dots: boolean;
	point: (id: string | null) => void;
}
const FlowContext = createContext<FlowState>({ chain: null, dots: false, point: () => {} });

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
	const [pointed, point] = useState<string | null>(null);
	const state = useMemo(
		() => ({
			chain: pointed === null ? null : flowChain(links, pointed),
			dots: links.length <= MAX_DOTS,
			point,
		}),
		[links, pointed],
	);
	return (
		<FlowContext value={state}>
			<figure
				className="flow flex flex-col gap-1"
				data-still={still || undefined}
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
	const { chain, point } = useContext(FlowContext);
	return {
		"data-flow": chain ? (chain.nodes.has(id) ? "on" : "off") : undefined,
		style: { "--flow-step": step } as CSSProperties,
		onMouseEnter: () => point(id),
		onMouseLeave: () => point(null),
		// Only for the keyboard: a clicked box keeps the focus after the mouse has left.
		onFocus: (event: React.FocusEvent) => {
			if (event.target.matches(":focus-visible")) point(id);
		},
		onBlur: () => point(null),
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
				<circle className="flow-dot" r="3.5" style={{ offsetPath: `path("${path}")` }} />
			) : null}
			{children}
		</g>
	);
}
