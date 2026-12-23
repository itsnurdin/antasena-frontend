"use client";

import { Search } from "lucide-react";
import { openSearch } from "./open-search";

/** Looks like a search box because it opens one. */
export function SearchTrigger({ className = "" }: { className?: string }) {
	return (
		<button
			type="button"
			aria-haspopup="dialog"
			aria-keyshortcuts="Control+K Meta+K"
			onClick={openSearch}
			className={`flex items-center gap-2 rounded-md border border-line bg-surface px-3 text-left text-sm text-muted hover:border-accent ${className}`}
		>
			<Search size={16} aria-hidden="true" className="shrink-0" />
			<span className="min-w-0 flex-1 truncate">Search datasets, jobs and pages</span>
			<span
				aria-hidden="true"
				className="shrink-0 rounded-sm border border-line bg-surface2 px-1.5 font-mono text-[11px] max-[900px]:hidden"
			>
				Ctrl K
			</span>
		</button>
	);
}
