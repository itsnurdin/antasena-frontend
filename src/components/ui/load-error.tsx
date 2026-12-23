import { AlertCircle } from "lucide-react";
import { accessDeniedMessage, isRetryable } from "@/lib/access-error";

/** A page or panel that could not load. No Retry for a 401, 403 or 404: retrying cannot fix those. */
export function LoadError({
	title,
	subject,
	error,
	onRetry,
}: {
	title: string;
	/** What was being read, for "you do not have access to …". */
	subject: string;
	error: unknown;
	onRetry: () => void;
}) {
	return (
		<div role="alert" className="rounded-lg border border-line bg-surface p-5">
			<div className="flex items-center gap-2 font-semibold text-ink">
				<AlertCircle size={18} className="text-bad" aria-hidden="true" />
				{title}
			</div>
			<p className="mt-2 text-sm text-muted">
				{accessDeniedMessage(error, subject) ??
					(error instanceof Error ? error.message : "Unknown API error")}
			</p>
			{isRetryable(error) ? (
				<button
					type="button"
					onClick={onRetry}
					className="mt-3 rounded-md border border-line px-3 py-2 text-sm text-ink hover:border-accent"
				>
					Retry
				</button>
			) : null}
		</div>
	);
}
