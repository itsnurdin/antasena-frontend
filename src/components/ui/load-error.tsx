import { AlertCircle } from "lucide-react";
import { accessDeniedMessage, isRetryable } from "@/lib/access-error";

/**
 * Anything that could not load: a page, a list or a panel. No Retry for a 401, 403 or 404:
 * retrying cannot fix those.
 */
export function LoadError({
	title,
	subject,
	error,
	message,
	inPanel = false,
	onRetry,
}: {
	title: string;
	/** What was being read, for "you do not have access to …". */
	subject: string;
	error: unknown;
	/** Said instead of the error's own text, when that text is not meant for the reader. */
	message?: string;
	/** Already inside a card, so it draws none of its own. */
	inPanel?: boolean;
	onRetry: () => void;
}) {
	return (
		<div role="alert" className={inPanel ? "p-5" : "card p-5"}>
			<div className="flex items-center gap-2 font-semibold text-ink">
				<AlertCircle size={18} className="shrink-0 text-bad" aria-hidden="true" />
				{title}
			</div>
			<p className="mt-2 text-sm text-muted">
				{accessDeniedMessage(error, subject) ??
					message ??
					(error instanceof Error ? error.message : "Unknown API error")}
			</p>
			{isRetryable(error) ? (
				<button type="button" onClick={onRetry} className="btn mt-3">
					Retry
				</button>
			) : null}
		</div>
	);
}
