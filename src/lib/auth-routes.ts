/**
 * Auth routes, EXACTLY the names of the deployment guide phase-P-07 (new-antasena-deployment,
 * IP-4). All of them live under the BFF prefix `/api`, so the single-origin Ingress needs no
 * extra route. The browser never holds a token: the BFF sets an HttpOnly session cookie.
 */
export const AUTH_ROUTES = {
	login: "/api/auth/google/login",
	callback: "/api/auth/google/callback",
	refresh: "/api/auth/refresh",
	logout: "/api/auth/logout",
	me: "/api/v1/me",
} as const;

const DEFAULT_RETURN = "/catalog";
/** The backend refuses a longer return path and falls back to "/". */
const MAX_RETURN_LENGTH = 512;

/**
 * A return path is accepted only when it is an internal absolute path. Anything else (another
 * host, a scheme, a protocol-relative "//", a backslash, a control character, more than 512
 * characters, or any /api path, the auth routes among them, which would loop) falls back to the
 * catalog. This keeps login from becoming an
 * open redirect.
 */
export function safeReturnPath(raw: string | null | undefined): string {
	if (!raw || !raw.startsWith("/")) return DEFAULT_RETURN;
	if (raw.startsWith("//") || raw.includes("\\")) return DEFAULT_RETURN;
	// biome-ignore lint/suspicious/noControlCharactersInRegex: rejecting control characters is the point
	if (/[\u0000-\u001f\u007f]/.test(raw)) return DEFAULT_RETURN;
	if (raw.length > MAX_RETURN_LENGTH) return DEFAULT_RETURN;
	// Check the destination after decoding and browser dot-segment normalization.
	try {
		const path = decodeURIComponent(raw.split(/[?#]/, 1)[0]);
		// biome-ignore lint/suspicious/noControlCharactersInRegex: rejecting decoded control characters
		if (path.startsWith("//") || /[\\?#\u0000-\u001f\u007f]/.test(path)) return DEFAULT_RETURN;
		const { pathname } = new URL(path, "https://antasena.invalid");
		if (pathname === "/api" || pathname.startsWith("/api/")) return DEFAULT_RETURN;
	} catch {
		return DEFAULT_RETURN;
	}
	return raw;
}

export function loginUrl(apiUrl: string, returnPath: string | null | undefined): string {
	return `${apiUrl}${AUTH_ROUTES.login}?next=${encodeURIComponent(safeReturnPath(returnPath))}`;
}
