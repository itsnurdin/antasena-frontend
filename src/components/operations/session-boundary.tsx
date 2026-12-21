"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect, useState } from "react";
import { API_URL, ApiError, setUnauthorizedHandler } from "@/lib/api";
import { loginUrl } from "@/lib/auth-routes";
import { currentHostname, isLocalHostname } from "@/lib/local-host";
import { operationsApi } from "@/lib/operations-api";

/** Internal return path of the page the user is on, for the login link. */
function currentPath(): string {
	if (typeof window === "undefined") return "/catalog";
	return `${window.location.pathname}${window.location.search}`;
}

/**
 * The app is blocked ONLY while there is no session data yet (checking, or the first answer was an
 * error). Once a session has been read, a failed background poll (503, network blip, BFF rollout, or
 * a real 401) keeps the children mounted, so unsaved drafts survive, and shows a banner instead.
 * A real 401 offers sign-in in a new tab so the draft on screen is not discarded.
 */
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
	// A 401 from any API call revalidates the session at once instead of waiting for the next poll.
	useEffect(() => {
		setUnauthorizedHandler(() => {
			void client.invalidateQueries({ queryKey: ["session"] });
		});
		return () => setUnauthorizedHandler(null);
	}, [client]);

	const data = session.data;
	const who = data?.display_name || data?.person_id || "";
	const unauthorized = session.error instanceof ApiError && session.error.status === 401;
	const forbidden = session.error instanceof ApiError && session.error.status === 403;
	if (!data && session.isPending) return <output>Checking session…</output>;
	if (!data)
		return (
			<section className="m-8 space-y-3" aria-label="Authentication">
				<h1 className="text-xl font-semibold">Sign in to Antasena</h1>
				<p className="max-w-prose text-muted">
					Antasena is the self-service data platform: find datasets and their definitions,
					and check job history. Sign in with your organization account to see what your
					role allows.
				</p>
				<p role="alert">
					{unauthorized
						? "Your session is missing or expired. Sign in with the configured identity provider."
						: forbidden
							? "Your account does not have access. Contact the platform administrator."
							: "Identity service unavailable. No local identity is substituted."}
				</p>
				<a
					className="inline-flex min-h-11 items-center text-accent underline"
					href={loginUrl(API_URL, currentPath())}
				>
					Sign in with organizational SSO
				</a>
				<button type="button" onClick={() => session.refetch()} className="ml-4 underline">
					Retry
				</button>
			</section>
		);
	// Fail closed: a BFF with authentication off is shown only on the local machine (BL-FE-8).
	if (data.auth_mode === "disabled" && !isLocalHostname(currentHostname()))
		return (
			<section className="m-8 space-y-3" aria-label="Authentication">
				<h1 className="text-xl font-semibold">Antasena is not available</h1>
				<p role="alert">
					Sign-in is switched off on this server, so no data is shown. Contact the
					platform administrator.
				</p>
			</section>
		);
	return (
		<>
			<div className="flex flex-wrap items-center justify-end gap-3 border-b border-line px-5 py-1 text-xs">
				<span>
					{data.auth_mode === "disabled"
						? "Preview · no sign-in"
						: "Authenticated session"}
				</span>
				<span className="max-w-64 truncate" title={data.email || data.person_id}>
					{who}
				</span>
				{data.auth_mode !== "disabled" && (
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
			{session.isError && unauthorized && (
				<div
					role="alert"
					className="flex flex-wrap items-center gap-3 border-b border-line bg-surface px-5 py-2 text-sm"
				>
					<span>
						Your session has expired. What is on screen is kept; sign in again, then
						continue.
					</span>
					<a
						className="text-accent underline"
						href={loginUrl(API_URL, currentPath())}
						target="_blank"
						rel="noopener noreferrer"
					>
						Sign in again (new tab)
					</a>
				</div>
			)}
			{session.isError && forbidden && (
				<p role="alert" className="border-b border-line px-5 py-2 text-sm">
					Your account does not have access. What is on screen is kept; saving remains
					subject to server authorization. Contact the platform administrator.
				</p>
			)}
			{session.isError && !unauthorized && !forbidden && (
				<output className="flex flex-wrap items-center gap-3 border-b border-line bg-surface px-5 py-2 text-sm">
					<span>
						Identity service temporarily unreachable. Showing the last known session;
						saving may fail until it returns.
					</span>
					<button type="button" onClick={() => session.refetch()} className="underline">
						Retry
					</button>
				</output>
			)}
			{children}
		</>
	);
}
