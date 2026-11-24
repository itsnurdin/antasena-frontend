/**
 * Hosts on which a BFF with authentication switched off (`auth_mode: "disabled"`) may be shown.
 * The BFF refuses that mode outside local/test settings; the UI also fails closed on any other host,
 * so a misconfigured cluster deployment never shows data without sign-in. One image serves every
 * environment, so this is decided at runtime from the page host, not at build time.
 */
export function isLocalHostname(hostname: string): boolean {
	const host = hostname.toLowerCase().replace(/^\[|\]$/g, "");
	return (
		host === "localhost" ||
		host.endsWith(".localhost") ||
		host === "::1" ||
		/^127(\.\d{1,3}){3}$/.test(host)
	);
}

/** Hostname of the current page; empty on the server, where nothing is rendered for a session yet. */
export function currentHostname(): string {
	return typeof window === "undefined" ? "" : window.location.hostname;
}
