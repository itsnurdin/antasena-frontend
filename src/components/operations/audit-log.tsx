"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { PageHead } from "@/components/portal/page-head";
import { SampleTag, Tag } from "@/components/portal/tag";
import { Breakable } from "@/components/ui/breakable";
import { EpochTime } from "@/components/ui/epoch-time";
import { LoadError } from "@/components/ui/load-error";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { operationsApi } from "@/lib/operations-api";
import { SAMPLE_AUDIT } from "@/lib/sample/operations";
import { DISABLED_MESSAGE, useSessionQuery } from "./records";

export function AuditPage() {
	const session = useSessionQuery();
	const disabled = session.data?.workflows_enabled === false;
	const query = useInfiniteQuery({
		queryKey: ["audit"],
		queryFn: ({ pageParam }) => operationsApi.audit(pageParam),
		initialPageParam: undefined as number | undefined,
		getNextPageParam: (last) => last.before ?? undefined,
		enabled: !session.isPending && !disabled,
	});
	// A failed refresh hides events; a failed "load older" keeps them.
	const failed = !disabled && query.isError && !query.isFetchNextPageError;
	const events = failed ? undefined : query.data?.pages.flatMap((page) => page.items);
	return (
		<>
			<PageHead
				title="Audit log"
				aside={
					disabled ? (
						<SampleTag what="Example events. None of them happened on this platform." />
					) : null
				}
			>
				Changes made through Antasena, newest first. Sign-ins are not recorded here, and how
				long the log is kept is not decided yet.
				{disabled ? ` ${DISABLED_MESSAGE}` : null}
			</PageHead>
			{failed ? (
				<LoadError
					title="Audit records unavailable or unauthorized"
					subject="the audit log"
					error={query.error}
					message="Nothing is shown because it could not be read."
					onRetry={() => void query.refetch()}
				/>
			) : !disabled && query.isPending ? (
				<LoadingSkeleton label="Loading audit records…" />
			) : (
				<section className="panel">
					{!disabled && events?.length === 0 ? (
						<p className="pb muted">No visible namespace events.</p>
					) : (
						<ScrollArea label="Audit events" className="tw">
							<table
								aria-label={
									disabled ? "Example audit events" : "Audit events, newest first"
								}
							>
								<thead>
									<tr>
										<th scope="col">Time</th>
										<th scope="col">Actor</th>
										<th scope="col">Action</th>
										<th scope="col">Detail</th>
									</tr>
								</thead>
								<tbody>
									{disabled
										? SAMPLE_AUDIT.map((e) => (
												<tr key={e.time}>
													<td className="mono">{e.time}</td>
													<td className="mono">{e.actor}</td>
													<td>
														<Tag>{e.action}</Tag>
													</td>
													<td>{e.detail}</td>
												</tr>
											))
										: events?.map((e) => (
												<tr key={e.seq}>
													<td className="mono whitespace-nowrap">
														<EpochTime seconds={e.at} />
													</td>
													<td className="mono">
														<Breakable text={e.actor} />
													</td>
													<td>
														<Tag>{e.action}</Tag>
													</td>
													<td>
														<Breakable text={e.resource} />{" "}
														<span className="muted">
															· namespace {e.namespace}
														</span>
													</td>
												</tr>
											))}
								</tbody>
							</table>
						</ScrollArea>
					)}
					{query.isFetchNextPageError && !disabled ? (
						<p role="alert" className="pb">
							Older events could not be loaded.
						</p>
					) : null}
					{query.hasNextPage && !disabled ? (
						<div className="pb">
							<button
								type="button"
								className="btn"
								disabled={query.isFetchingNextPage}
								onClick={() => void query.fetchNextPage()}
							>
								{query.isFetchingNextPage
									? "Loading older events…"
									: "Load older events"}
							</button>
						</div>
					) : null}
				</section>
			)}
		</>
	);
}
