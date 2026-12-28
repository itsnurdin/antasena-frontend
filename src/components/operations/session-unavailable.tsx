import { LoadError } from "@/components/ui/load-error";

export function SessionUnavailable({ error, onRetry }: { error: unknown; onRetry: () => void }) {
	return (
		<LoadError
			title="Session unavailable"
			subject="your session"
			error={error}
			message="Your permissions could not be read, so none are shown. This is not the same as having none."
			inPanel
			onRetry={onRetry}
		/>
	);
}
