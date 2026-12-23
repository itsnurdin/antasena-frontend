import { ApiError } from "@/lib/api";

/**
 * User-facing text for an authorization failure, or null when the error is
 * not a 401/403. Mirrors the wording of the metadata pages
 * (MetadataRequestError) so every view says "no access" the same way.
 */
export function accessDeniedMessage(error: unknown, subject: string): string | null {
	if (!(error instanceof ApiError)) return null;
	if (error.status === 403) return `Your current permissions do not allow access to ${subject}.`;
	if (error.status === 401) return "Your session has expired. Sign in again to continue.";
	return null;
}

export function isNotFound(error: unknown): boolean {
	return error instanceof ApiError && error.status === 404;
}

/** A 403 or 404 will not change on retry; a 401 is fixed by signing in, not by retrying. */
export function isRetryable(error: unknown): boolean {
	return accessDeniedMessage(error, "") === null && !isNotFound(error);
}
