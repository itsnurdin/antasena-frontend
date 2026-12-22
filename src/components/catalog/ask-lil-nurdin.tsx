"use client";

import { useState } from "react";
import { requestAsk } from "@/components/companion/ask-request";

/** Opens Lil Nurdin with this table chosen. Nothing is sent until the person presses Send. */
export function AskLilNurdin({ id }: { id: string }) {
	const [unavailable, setUnavailable] = useState(false);
	return (
		<div className="pt-1">
			<button
				type="button"
				className="inline-flex min-h-8 items-center rounded-md border border-line bg-surface px-2.5 text-xs font-semibold text-accent hover:bg-accent-soft max-[1100px]:min-h-11"
				onClick={() => setUnavailable(!requestAsk(id))}
			>
				Ask Lil Nurdin about this table
			</button>
			{unavailable ? (
				<output className="mt-1 block text-xs text-muted">
					Lil Nurdin chat is not available right now. Sign in, and show Lil Nurdin with
					the button in the top bar if it is hidden.
				</output>
			) : null}
		</div>
	);
}
