"use client";

import { useState } from "react";
import type { AssistantSource } from "@/lib/assistant-api";
import { answerWithSources } from "@/lib/citations";

/** Copies the answer plus the sources it cites. Nothing is sent anywhere. */
export function CopyAnswer({ answer, sources }: { answer: string; sources?: AssistantSource[] }) {
	const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
	return (
		<span className="inline-flex items-center gap-2 text-xs">
			<button
				type="button"
				className="underline"
				onClick={async () => {
					try {
						await navigator.clipboard.writeText(answerWithSources(answer, sources));
						setState("copied");
					} catch {
						setState("failed");
					}
				}}
			>
				Copy answer with sources
			</button>
			{state === "copied" ? <output className="text-muted">Copied</output> : null}
			{state === "failed" ? <output className="text-bad">Could not copy</output> : null}
		</span>
	);
}
