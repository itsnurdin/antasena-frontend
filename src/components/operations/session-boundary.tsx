"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { API_URL, ApiError } from "@/lib/api";
import { operationsApi } from "@/lib/operations-api";

export function SessionBoundary({ children }: { children: ReactNode }) {
	const client = useQueryClient();
	const [message, setMessage] = useState("");
	const session = useQuery({
		queryKey: ["session"],
		queryFn: operationsApi.session,
		retry: false,
		staleTime: 0,
		refetchOnWindowFocus: true,
		refetchInterval: 60_000,
	});
	if (session.isPending) return <output>Checking session…</output>;
	if (session.isError)
		return (
			<section className="m-8 space-y-3" aria-label="Authentication">
				<h1 className="text-xl font-semibold">Sign in to Antasena</h1>
				<p role="alert">
					{session.error instanceof ApiError && session.error.status === 401
						? "Your session is missing or expired. Sign in with the configured identity provider."
						: "Identity service unavailable. No local identity is substituted."}
				</p>
				<a className="text-accent underline" href={`${API_URL}/auth/login`}>
					Sign in with organizational SSO
				</a>
				<button type="button" onClick={() => session.refetch()} className="ml-4 underline">
					Retry
				</button>
			</section>
		);
	return (
		<>
			<div className="flex flex-wrap items-center justify-end gap-3 border-b border-line px-5 py-1 text-xs">
				<span>
					{session.data.mode === "disabled"
						? "Isolated development preview"
						: "Authenticated session"}
				</span>
				<span className="max-w-64 truncate" title={session.data.subject}>
					{session.data.subject}
				</span>
				{session.data.mode === "oidc" && (
					<button
						type="button"
						className="underline"
						onClick={async () => {
							try {
								await operationsApi.logout();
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
				{message && <p role="alert">{message}</p>}
			</div>
			{children}
		</>
	);
}
