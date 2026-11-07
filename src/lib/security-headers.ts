/**
 * Security response headers sent by the app itself (decision D-OPEN-16: not by an Ingress
 * snippet). HSTS is NOT set here: ingress-nginx sends it on HTTPS.
 *
 * Plain module on purpose (no `@/` alias, no framework import): next.config.ts imports it.
 *
 * CSP notes. With the UI and the BFF on one origin (decision A8) `connect-src 'self'` is enough.
 * Next.js App Router emits inline bootstrap scripts and inline styles, so BOTH `script-src` and
 * `style-src` keep 'unsafe-inline' unless every page is rendered per request with a nonce
 * (middleware/proxy). That is a stricter step
 * still open (see docs/DEPLOYMENT-BACKLOG.md, BL-FE-3). Everything else is locked down: no object,
 * no framing, no foreign base or form target, no third-party host. Fonts are self-hosted by
 * next/font at build time. 'unsafe-eval' is allowed only in `next dev` (React debugging, HMR).
 */
export interface HeaderPair {
	key: string;
	value: string;
}

export interface SecurityHeaderOptions {
	/** NEXT_PUBLIC_API_URL: empty means same origin. */
	apiUrl: string;
	dev: boolean;
}

/** An absolute http(s) API origin to allow in connect-src, or null (same origin, or unusable). */
function apiOrigin(apiUrl: string): string | null {
	try {
		const url = new URL(apiUrl);
		return url.protocol === "http:" || url.protocol === "https:" ? url.origin : null;
	} catch {
		return null;
	}
}

export function buildCsp({ apiUrl, dev }: SecurityHeaderOptions): string {
	const origin = apiUrl ? apiOrigin(apiUrl) : null;
	const directives: [string, string[]][] = [
		["default-src", ["'self'"]],
		["script-src", ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : [])]],
		["style-src", ["'self'", "'unsafe-inline'"]],
		["img-src", ["'self'", "data:", "blob:"]],
		["font-src", ["'self'", "data:"]],
		["connect-src", ["'self'", ...(origin ? [origin] : [])]],
		["object-src", ["'none'"]],
		["frame-ancestors", ["'none'"]],
		["base-uri", ["'self'"]],
		["form-action", ["'self'"]],
	];
	return directives.map(([name, values]) => `${name} ${values.join(" ")}`).join("; ");
}

export function buildSecurityHeaders(options: SecurityHeaderOptions): HeaderPair[] {
	return [
		{ key: "Content-Security-Policy", value: buildCsp(options) },
		// Stage inline-handler denial without changing executable bootstrap scripts or rendering.
		// A per-request nonce still requires an approved dynamic-rendering decision and runner proof.
		{
			key: "Content-Security-Policy-Report-Only",
			value: `${buildCsp(options)}; script-src-attr 'none'`,
		},
		{ key: "X-Content-Type-Options", value: "nosniff" },
		{ key: "X-Frame-Options", value: "DENY" },
		{ key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
		{
			key: "Permissions-Policy",
			value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
		},
	];
}
