/** Build/test configuration only. Invalid values are never echoed in startup errors. */
export function runnerOrigin(raw: string | undefined): string | undefined {
	if (!raw) return undefined;
	const message = "ANTASENA_E2E_BASE_URL requires a credential-free HTTP(S) origin";
	let parsed: URL;
	try {
		parsed = new URL(raw);
	} catch {
		throw new Error(message);
	}
	if (
		!["http:", "https:"].includes(parsed.protocol) ||
		parsed.username ||
		parsed.password ||
		parsed.pathname !== "/" ||
		parsed.search ||
		parsed.hash
	)
		throw new Error(message);
	return parsed.origin;
}

export function buildWorkers(raw: string | undefined): number {
	if (!raw) return 1;
	if (!/^[1-8]$/.test(raw))
		throw new Error("ANTASENA_BUILD_CPUS requires an integer from 1 through 8");
	return Number(raw);
}
