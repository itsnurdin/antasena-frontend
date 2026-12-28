/** Placeholder blocks shown while data loads. Decorative: the caller keeps the loading text for screen readers. */
export function Skeleton({ className = "" }: { className?: string }) {
	return (
		<span
			aria-hidden="true"
			className={`block rounded-md bg-line motion-safe:animate-pulse ${className}`}
		/>
	);
}

const ROW_KEYS = ["r1", "r2", "r3", "r4", "r5"];

/** A panel or page still loading: placeholder rows, with the message for screen readers. */
export function LoadingSkeleton({ label, className = "" }: { label: string; className?: string }) {
	return (
		<output className={`block space-y-3 ${className}`}>
			<span className="sr-only">{label}</span>
			<Skeleton className="h-6 w-1/3" />
			{ROW_KEYS.map((key) => (
				<Skeleton key={key} className="h-10 w-full" />
			))}
		</output>
	);
}
