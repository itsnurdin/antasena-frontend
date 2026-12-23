"use client";

import Link from "next/link";

/** What stays on screen when a page breaks while it is drawn. Says what is known and nothing more. */
export function PageError({ error, retry }: { error: unknown; retry: () => void }) {
	const digest =
		typeof error === "object" && error !== null && "digest" in error
			? String(error.digest ?? "")
			: "";
	return (
		<section role="alert" className="max-w-xl card p-5">
			<h1>This page stopped working</h1>
			<p className="mt-2 text-muted">
				Something went wrong while drawing it. The rest of Antasena still works, and nothing
				was sent or changed by this error.
			</p>
			{digest ? <p className="mt-2 text-xs text-muted">Error reference: {digest}</p> : null}
			<div className="mt-4 flex flex-wrap gap-3">
				<button type="button" className="btn btn-primary" onClick={retry}>
					Try again
				</button>
				<Link href="/home" className="btn">
					Go to Home
				</Link>
			</div>
		</section>
	);
}
