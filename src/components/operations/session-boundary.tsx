"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useEffect } from "react";
import { API_URL, ApiError, setUnauthorizedHandler } from "@/lib/api";
import { loginUrl } from "@/lib/auth-routes";
import { currentHostname, isLocalHostname } from "@/lib/local-host";
import { operationsApi } from "@/lib/operations-api";
import { AuthCard, SIGN_IN_BUTTON } from "./auth-card";

/** Internal return path of the page the user is on, for the login link. */
function currentPath(): string {
	if (typeof window === "undefined") return "/catalog";
	return `${window.location.pathname}${window.location.search}`;
}

/**
 * The app is blocked ONLY while there is no session data yet (checking, or the first answer was an
 * error). Once a session has been read, a failed background poll (503, network blip, BFF rollout, or
 * a real 401) keeps the children mounted, so unsaved drafts survive, and shows a banner instead.
 * A real 401 offers sign-in in a new tab so the draft on screen is not discarded. Who is signed in,
 * and Sign out, are in the menu (MenuFooter).
 */
export function SessionBoundary({ children }: { children: ReactNode }) {
	const client = useQueryClient();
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
	const unauthorized = session.error instanceof ApiError && session.error.status === 401;
	const forbidden = session.error instanceof ApiError && session.error.status === 403;
	if (!data && session.isPending)
		return (
			<output className="grid min-h-screen place-items-center text-muted">
				Checking session…
			</output>
		);
	if (!data)
		return (
			<AuthCard label="Authentication" title="Sign in to Antasena">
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
				<a className={SIGN_IN_BUTTON} href={loginUrl(API_URL, currentPath())}>
					Sign in with organizational SSO
				</a>
				<button type="button" onClick={() => session.refetch()} className="ml-4 link">
					Retry
				</button>
			</AuthCard>
		);
	// Fail closed: a BFF with authentication off is shown only on the local machine (BL-FE-8).
	if (data.auth_mode === "disabled" && !isLocalHostname(currentHostname()))
		return (
			<AuthCard label="Authentication" title="Antasena is not available">
				<p role="alert">
					Sign-in is switched off on this server, so no data is shown. Contact the
					platform administrator.
				</p>
			</AuthCard>
		);
	return (
		// The app takes the height a banner leaves; always here, so a banner remounts nothing.
		<div className="flex h-dvh flex-col">
			{session.isError && unauthorized && (
				<div
					role="alert"
					className="flex shrink-0 flex-wrap items-center gap-3 border-b border-line bg-surface px-5 py-2 text-sm"
				>
					<span>
						Your session has expired. What is on screen is kept; sign in again, then
						continue.
					</span>
					<a
						className="link"
						href={loginUrl(API_URL, currentPath())}
						target="_blank"
						rel="noopener noreferrer"
					>
						Sign in again (new tab)
					</a>
				</div>
			)}
			{session.isError && forbidden && (
				<p role="alert" className="shrink-0 border-b border-line px-5 py-2 text-sm">
					Your account does not have access. What is on screen is kept; saving remains
					subject to server authorization. Contact the platform administrator.
				</p>
			)}
			{session.isError && !unauthorized && !forbidden && (
				<output className="flex shrink-0 flex-wrap items-center gap-3 border-b border-line bg-surface px-5 py-2 text-sm">
					<span>
						Identity service temporarily unreachable. Showing the last known session;
						saving may fail until it returns.
					</span>
					<button type="button" onClick={() => session.refetch()} className="link">
						Retry
					</button>
				</output>
			)}
			{children}
		</div>
	);
}
