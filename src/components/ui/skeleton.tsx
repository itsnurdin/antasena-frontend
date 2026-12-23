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

const TILE_KEYS = ["one", "two", "three", "four"];

/** Four stat-tile placeholders, the shape of the overview and catalog summary cards. */
export function StatSkeleton({ count = 4 }: { count?: number }) {
	return (
		<div className={`grid grid-cols-1 gap-3 ${count > 2 ? "sm:grid-cols-2" : ""}`}>
			{TILE_KEYS.slice(0, count).map((key) => (
				<div
					key={key}
					className="flex items-center gap-3 rounded-md border border-line p-3"
				>
					<Skeleton className="size-10 shrink-0" />
					<div className="min-w-0 flex-1 space-y-2">
						<Skeleton className="h-3 w-24" />
						<Skeleton className="h-6 w-14" />
					</div>
				</div>
			))}
		</div>
	);
}
