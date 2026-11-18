"use client";

export type PetWork = {
	phase: "thinking" | "answering" | "done" | "failed";
	elapsed: number;
	stop: () => void;
};

const LABELS: Record<PetWork["phase"], string> = {
	thinking: "Thinking…",
	answering: "Answering…",
	done: "Done",
	failed: "Couldn't answer",
};

/**
 * A speech bubble over the pet while it works on a question. It shows the phase only, never any
 * question or answer text (streamed text is provisional until the final reply).
 */
export function WorkBubble({ work }: { work: PetWork }) {
	const busy = work.phase === "thinking" || work.phase === "answering";
	return (
		<output
			data-testid="pet-bubble"
			className="absolute bottom-full left-1/2 mb-1 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-xl border border-line bg-bg px-3 py-1.5 text-xs shadow-md"
		>
			<span>
				{LABELS[work.phase]}
				{busy && work.elapsed >= 3 ? ` ${work.elapsed} s` : ""}
			</span>
			{busy && (
				<button type="button" className="underline" onClick={work.stop}>
					Stop
				</button>
			)}
			<span
				aria-hidden="true"
				className="absolute top-full left-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1 rotate-45 border-r border-b border-line bg-bg"
			/>
		</output>
	);
}
