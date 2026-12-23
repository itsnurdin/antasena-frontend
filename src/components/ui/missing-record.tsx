import type { ReactNode } from "react";

/**
 * A record that is not there (404). That is an answer, not a failure: no alarm and no Retry, but the
 * page keeps its heading and says where to go next.
 */
export function MissingRecord({
	id,
	title,
	children,
}: {
	id: string;
	/** What is not there, for example "No data contract is declared for this dataset". */
	title: string;
	/** Links to the places that can help. */
	children?: ReactNode;
}) {
	return (
		<section className="card p-5">
			<h1 className="wrap-anywhere">{id}</h1>
			<output className="mt-1 block text-muted">{title}</output>
			{children ? (
				<div className="mt-4 flex flex-wrap items-center gap-3">{children}</div>
			) : null}
		</section>
	);
}
