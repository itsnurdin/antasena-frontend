"use client";

import { useEffect } from "react";
import { API_URL } from "@/lib/api";
import { describeAuthError } from "@/lib/auth-errors";
import { loginUrl } from "@/lib/auth-routes";

/** Shown at `/?auth_error=<code>` after a failed browser login. Outside the session boundary. */
export function AuthErrorView({ code }: { code: string }) {
	const error = describeAuthError(code);
	// The code has done its job once it is on screen; do not keep it in the URL, bookmarks or logs.
	useEffect(() => {
		window.history.replaceState(null, "", window.location.pathname);
	}, []);
	if (!error) return null;
	return (
		<section className="m-8 max-w-xl space-y-3" aria-label="Sign-in problem">
			<h1 className="text-xl font-semibold">{error.title}</h1>
			<p role="alert">{error.message}</p>
			{error.hint && <p>{error.hint}</p>}
			<a className="text-accent underline" href={loginUrl(API_URL, "/catalog")}>
				Try signing in again
			</a>
		</section>
	);
}
