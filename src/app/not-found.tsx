import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/layout/app-shell";
import { SessionBoundary } from "@/components/operations/session-boundary";

export const metadata: Metadata = { title: "Page not found" };

/** For addresses that match no route. It renders outside the app layout, so it brings the shell. */
export default function NotFound() {
	return (
		<SessionBoundary>
			<AppShell>
				<div className="max-w-xl rounded-lg border border-line bg-surface p-6">
					<p className="eyebrow">Error 404</p>
					<h1 className="mt-1 text-2xl">Page not found</h1>
					<p className="mt-2 text-muted">
						Nothing is published at this address. Check the link, or start from one of
						these pages.
					</p>
					<div className="mt-4 flex flex-wrap gap-3">
						<Link
							href="/home"
							className="rounded-md bg-accent px-3 py-2 font-semibold text-accent-ink hover:opacity-90"
						>
							Go to Home
						</Link>
						<Link
							href="/catalog"
							className="rounded-md border border-line px-3 py-2 text-accent hover:bg-accent-soft"
						>
							Browse the data catalog
						</Link>
					</div>
				</div>
			</AppShell>
		</SessionBoundary>
	);
}
