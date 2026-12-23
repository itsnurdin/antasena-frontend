"use client";

import { useEffect } from "react";
import { API_URL } from "@/lib/api";
import { describeAuthError } from "@/lib/auth-errors";
import { loginUrl } from "@/lib/auth-routes";
import { AuthCard, SIGN_IN_BUTTON } from "./auth-card";

/** Shown at `/?auth_error=<code>` after a failed browser login. Outside the session boundary. */
export function AuthErrorView({ code }: { code: string }) {
	const error = describeAuthError(code);
	// The code has done its job once it is on screen; do not keep it in the URL, bookmarks or logs.
	useEffect(() => {
		window.history.replaceState(null, "", window.location.pathname);
	}, []);
	if (!error) return null;
	return (
		<AuthCard label="Sign-in problem" title={error.title}>
			<p role="alert">{error.message}</p>
			{error.hint && <p>{error.hint}</p>}
			<a className={SIGN_IN_BUTTON} href={loginUrl(API_URL, "/catalog")}>
				Try signing in again
			</a>
		</AuthCard>
	);
}
