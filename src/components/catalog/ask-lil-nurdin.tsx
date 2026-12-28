"use client";

import { useState } from "react";
import { requestAsk } from "@/components/companion/ask-request";

/** Opens Lil Nurdin with this table chosen. Nothing is sent until the person presses Send. */
export function AskLilNurdin({ id }: { id: string }) {
	const [unavailable, setUnavailable] = useState(false);
	return (
		<>
			<button
				type="button"
				className="btn sm"
				aria-label="Ask Lil Nurdin about this table"
				title="Ask Lil Nurdin about this table"
				onClick={() => setUnavailable(!requestAsk(id))}
			>
				Ask Lil Nurdin
			</button>
			{unavailable ? (
				<output className="muted order-last basis-full text-[13px]">
					Lil Nurdin chat is not available right now. Sign in, and show Lil Nurdin with
					the button at the bottom right if it is hidden.
				</output>
			) : null}
		</>
	);
}
