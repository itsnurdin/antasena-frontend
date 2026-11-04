/**
 * Failed browser logins come back as a redirect to `/?auth_error=<code>` (antasena-backend
 * docs/IDENTITY.md, commit 8174524). The code is a short fixed word; the page maps it to a human
 * message here. An unknown code gets a generic message and is never echoed.
 */
export const AUTH_ERROR_CODES = [
	"not_permitted",
	"cancelled",
	"invalid",
	"state",
	"rate_limited",
	"unavailable",
] as const;
export type AuthErrorCode = (typeof AUTH_ERROR_CODES)[number];

export interface AuthErrorDescription {
	title: string;
	message: string;
	/** Retry-After hint; only for rate limiting. */
	hint?: string;
}

const KNOWN: Record<AuthErrorCode, AuthErrorDescription> = {
	not_permitted: {
		title: "This account is not permitted",
		message:
			"You signed in at Google, but this account is not permitted to use Antasena. Use your organization account, or ask the platform team to add you.",
	},
	cancelled: {
		title: "Sign-in was canceled",
		message: "The sign-in at Google was canceled or refused. You can start it again.",
	},
	invalid: {
		title: "Sign-in could not be verified",
		message:
			"Google's answer could not be verified, so no session was started. Try again; if it keeps happening, tell the platform team.",
	},
	state: {
		title: "The sign-in attempt expired",
		message:
			"The sign-in was opened too long ago, in another tab, or with cookies blocked. Start the sign-in again from this tab.",
	},
	rate_limited: {
		title: "Too many sign-in attempts",
		message: "Too many sign-in attempts were made from this device.",
		hint: "Wait about a minute, then try again.",
	},
	unavailable: {
		title: "Sign-in cannot complete right now",
		message:
			"Google or the session store could not be reached, so nothing was decided. Try again in a moment.",
	},
};

const GENERIC: AuthErrorDescription = {
	title: "Sign-in failed",
	message:
		"The sign-in did not complete. Start it again; if it keeps failing, tell the platform team.",
};

/** null when there is no code at all (a normal visit). */
export function describeAuthError(code: string | null | undefined): AuthErrorDescription | null {
	if (code === undefined || code === null) return null;
	// hasOwn: "constructor", "__proto__", "toString" must not resolve through the prototype chain.
	return Object.hasOwn(KNOWN, code) ? KNOWN[code as AuthErrorCode] : GENERIC;
}

export function firstParam(value: string | string[] | undefined): string | undefined {
	return Array.isArray(value) ? value[0] : value;
}
