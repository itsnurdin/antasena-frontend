/**
 * Local development only. The release topology is ONE origin (UI and BFF behind one Ingress). A
 * browser on http://localhost:3000 calling an absolute http://localhost:18000 is a different
 * origin: mutations get 403 (the backend wants Sec-Fetch-Site: same-origin), cookies are not
 * shared the same way, and the login callback redirects to the API port. So an absolute
 * NEXT_PUBLIC_API_URL is NOT supported for mutations or login. Instead set
 * ANTASENA_DEV_API_PROXY=http://localhost:18000 and leave NEXT_PUBLIC_API_URL empty: `next dev`
 * then forwards /api/* to the backend and the browser stays on one origin. The Google redirect URI
 * of the dev client must then be http://localhost:3000/api/auth/google/callback (UNVERIFIED).
 */
export function devApiRewrites(
	proxy: string | undefined,
	dev: boolean,
): { source: string; destination: string }[] {
	if (!dev || !proxy) return [];
	let origin: string;
	try {
		const url = new URL(proxy);
		if (url.protocol !== "http:" && url.protocol !== "https:") return [];
		origin = url.origin;
	} catch {
		return [];
	}
	return [{ source: "/api/:path*", destination: `${origin}/api/:path*` }];
}

/** Explicit local standalone build; absent in release images. Never a browser API URL. */
export function localApiRewrites(proxy: string | undefined) {
	if (!proxy) return [];
	const message = "ANTASENA_LOCAL_API_PROXY requires a local HTTP origin";
	let url: URL;
	try {
		url = new URL(proxy);
	} catch {
		throw new Error(message);
	}
	if (
		url.protocol !== "http:" ||
		!["api", "localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
		url.username ||
		url.password ||
		url.pathname !== "/" ||
		url.search ||
		url.hash
	)
		throw new Error(message);
	return [{ source: "/api/:path*", destination: `${url.origin}/api/:path*` }];
}
