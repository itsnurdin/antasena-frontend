"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { operationsApi } from "@/lib/operations-api";
import { forgetUnsaved, mayLeave } from "@/lib/unsaved";

/** Who is signed in, and Sign out. It reads the session that SessionBoundary keeps fresh. */
export function AccountBar() {
	const client = useQueryClient();
	const [message, setMessage] = useState("");
	const { data } = useQuery({
		queryKey: ["session"],
		queryFn: operationsApi.session,
		enabled: false,
	});
	if (!data) return null;
	const preview = data.auth_mode === "disabled";
	return (
		<div className="flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-1 text-xs">
			<div className="flex min-w-0 flex-col items-end leading-tight">
				<span
					className="max-w-56 truncate font-semibold"
					title={data.email || data.person_id}
				>
					{data.display_name || data.person_id || ""}
				</span>
				<span className="text-xs text-muted">
					{preview ? "Preview · no sign-in" : "Authenticated session"}
				</span>
			</div>
			{!preview && (
				<button
					type="button"
					className="btn"
					onClick={async () => {
						// Asked first: once the session is gone the draft could not be saved.
						if (!mayLeave()) return;
						try {
							await operationsApi.logout();
							forgetUnsaved();
							client.clear();
							window.location.assign("/catalog");
						} catch {
							setMessage(
								"Logout failed. Retry; do not assume the session was revoked.",
							);
						}
					}}
				>
					Sign out
				</button>
			)}
			{message && (
				<p role="alert" className="w-full text-right text-bad">
					{message}
				</p>
			)}
		</div>
	);
}
