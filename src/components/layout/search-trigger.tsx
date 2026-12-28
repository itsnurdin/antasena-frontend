"use client";

import { Search } from "lucide-react";
import { openSearch } from "./open-search";

/** Looks like a search box because it opens one. `className` sets its colours. */
export function SearchTrigger({
	className = "",
	compact = false,
}: {
	className?: string;
	/** Icon only, for the folded sidebar. */
	compact?: boolean;
}) {
	return (
		<button
			type="button"
			aria-haspopup="dialog"
			aria-keyshortcuts="Control+K Meta+K"
			title={compact ? "Search (Ctrl K)" : undefined}
			onClick={openSearch}
			className={`flex min-h-9 shrink-0 items-center gap-2 rounded-md border text-left text-sm ${compact ? "mx-auto size-10 justify-center" : "min-w-0 px-2.5"} ${className}`}
		>
			<Search size={16} aria-hidden="true" className="shrink-0" />
			<span className={compact ? "sr-only" : "min-w-0 flex-1 truncate"}>
				Search<span className="sr-only"> datasets, jobs and pages</span>
			</span>
			{compact ? null : (
				<span
					aria-hidden="true"
					className="shrink-0 rounded-sm border border-current/25 px-1.5 text-xs max-[900px]:hidden"
				>
					Ctrl K
				</span>
			)}
		</button>
	);
}
