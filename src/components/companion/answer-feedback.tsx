"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import { type AssistantFeedbackReason, assistantApi } from "@/lib/assistant-api";

const REASONS: { code: AssistantFeedbackReason; label: string }[] = [
	{ code: "wrong", label: "It was wrong" },
	{ code: "unclear", label: "It was unclear" },
	{ code: "unsafe", label: "It was unsafe" },
	{ code: "other", label: "Something else" },
];

type State = "idle" | "reason" | "sending" | "done" | "already" | "error";

/** Rate one answer. Fixed reason codes only: no free text is collected or sent. */
export function AnswerFeedback({ requestId }: { requestId: string }) {
	const [state, setState] = useState<State>("idle");
	const send = async (rating: "up" | "down", reason?: AssistantFeedbackReason) => {
		setState("sending");
		try {
			await assistantApi.feedback(requestId, rating, reason);
			setState("done");
		} catch (error) {
			setState(error instanceof ApiError && error.status === 409 ? "already" : "error");
		}
	};
	if (state === "done")
		return <p className="mt-2 text-xs text-muted">Thanks, your rating was recorded.</p>;
	if (state === "already")
		return <p className="mt-2 text-xs text-muted">This answer was already rated.</p>;
	const busy = state === "sending";
	return (
		<div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
			{state === "reason" ? (
				<>
					<span className="text-muted">What went wrong?</span>
					{REASONS.map((reason) => (
						<button
							key={reason.code}
							type="button"
							disabled={busy}
							className="rounded-full border border-line px-2 py-0.5"
							onClick={() => void send("down", reason.code)}
						>
							{reason.label}
						</button>
					))}
					<button
						type="button"
						disabled={busy}
						className="underline"
						onClick={() => void send("down")}
					>
						Send without a reason
					</button>
				</>
			) : (
				<>
					<button
						type="button"
						disabled={busy}
						className="rounded-full border border-line px-2 py-0.5"
						onClick={() => void send("up")}
					>
						Helpful
					</button>
					<button
						type="button"
						disabled={busy}
						className="rounded-full border border-line px-2 py-0.5"
						onClick={() => setState("reason")}
					>
						Not helpful
					</button>
				</>
			)}
			{state === "error" && (
				<span role="alert" className="text-bad">
					Your rating could not be recorded. Try again.
				</span>
			)}
		</div>
	);
}
