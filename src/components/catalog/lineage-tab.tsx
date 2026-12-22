"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { accessDeniedMessage, isRetryable } from "@/lib/access-error";
import { catalogApi } from "@/lib/api";
import { LineageGraph } from "./lineage-graph";

export function LineageTab({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
	const [depth, setDepth] = useState(3);
	const [expanded, setExpanded] = useState(false);
	const dialog = useRef<HTMLDialogElement>(null);
	const dialogTitle = useId();
	// Opened after its contents have rendered, so focus lands on the Close button.
	useEffect(() => {
		if (expanded) dialog.current?.showModal();
	}, [expanded]);
	const query = useQuery({
		queryKey: ["lineage", id, depth],
		queryFn: () => catalogApi.lineage(id, depth),
		retry: false,
	});
	const lineage = query.isError ? undefined : query.data;
	const nodes = new Map(lineage?.nodes.map((node) => [node.id, node]));
	const canFollowJobs = lineage?.source === "morax_preview";

	function endpoint(nodeId: string) {
		const node = nodes.get(nodeId);
		if (!node || node.kind === "external" || node.kind === "unknown" || nodeId === id) {
			return <span>{nodeId}</span>;
		}
		if (node.kind === "job") {
			return <Link href={`/jobs/${encodeURIComponent(nodeId)}`}>{nodeId}</Link>;
		}
		return (
			<button type="button" className="text-accent underline" onClick={() => onOpen(nodeId)}>
				{nodeId}
			</button>
		);
	}

	// What qualifies the graph is shown wherever the graph is, the expanded dialog included.
	const caveats = (
		<>
			{canFollowJobs && (
				<p className="text-sm font-semibold">Preview of declared definitions</p>
			)}
			{lineage?.status === "partial" && <output>Partial lineage within this depth.</output>}
		</>
	);
	const note = <p className="text-xs text-muted">{lineage?.note}</p>;

	return (
		<div className="space-y-3">
			<div className="flex items-center justify-between gap-2">
				<label className="flex items-center gap-2 text-sm">
					Depth
					<select
						className="rounded-md border border-line bg-surface p-1"
						value={depth}
						onChange={(event) => setDepth(Number(event.target.value))}
					>
						{[1, 2, 3, 4, 5, 6].map((level) => (
							<option key={level} value={level}>
								{level}
							</option>
						))}
					</select>
				</label>
				{lineage?.edges.length && lineage.status !== "unavailable" ? (
					<button
						type="button"
						className="inline-flex min-h-8 items-center rounded-md border border-line bg-surface px-2.5 text-xs font-semibold text-accent hover:bg-accent-soft"
						onClick={() => setExpanded(true)}
					>
						Expand graph
					</button>
				) : null}
			</div>
			<dialog
				ref={dialog}
				aria-labelledby={dialogTitle}
				onClose={() => setExpanded(false)}
				className="m-auto w-[96vw] max-w-none overscroll-contain rounded-lg border border-line bg-surface p-3 text-ink backdrop:bg-black/60"
			>
				{expanded ? (
					<div className="space-y-2">
						<div className="flex items-center justify-between gap-3">
							<h2 id={dialogTitle} className="break-all font-mono text-sm">
								Lineage of {id}
							</h2>
							<button
								type="button"
								className="rounded-md border border-line px-3 py-1 text-sm hover:bg-surface2"
								onClick={() => dialog.current?.close()}
							>
								Close
							</button>
						</div>
						{lineage ? (
							<>
								{caveats}
								<LineageGraph
									lineage={lineage}
									onOpen={onOpen}
									className="h-[70dvh]"
								/>
								{note}
							</>
						) : (
							<p>Lineage could not be loaded.</p>
						)}
					</div>
				) : null}
			</dialog>
			{query.isPending && <LoadingSkeleton label="Loading lineage…" />}
			{query.isError && (
				<div role="alert" className="rounded-md border border-line p-3">
					<p>
						{accessDeniedMessage(query.error, "this lineage") ??
							"Lineage could not be loaded."}
					</p>
					{isRetryable(query.error) && (
						<button
							type="button"
							className="text-accent underline"
							onClick={() => void query.refetch()}
						>
							Retry lineage
						</button>
					)}
				</div>
			)}
			{lineage && (
				<>
					{caveats}
					{lineage.status === "unavailable" ? (
						<output>Service lineage unavailable</output>
					) : lineage.edges.length ? (
						<>
							<LineageGraph key={depth} lineage={lineage} onOpen={onOpen} />
							<details className="rounded-md border border-line p-2">
								<summary>Browse upstream and downstream relationships</summary>
								<div className="overflow-x-auto">
									<table
										className="metadata-table text-sm"
										aria-label="Lineage relationships"
									>
										<thead>
											<tr>
												<th scope="col">Source dataset</th>
												<th scope="col">Target dataset</th>
												<th scope="col">Producer job</th>
											</tr>
										</thead>
										<tbody>
											{lineage.edges.map((edge) => (
												<tr
													key={JSON.stringify([
														edge.source,
														edge.target,
														edge.via,
													])}
												>
													<td>{endpoint(edge.source)}</td>
													<td>{endpoint(edge.target)}</td>
													<td>
														{canFollowJobs && edge.via ? (
															<Link
																className="text-accent underline"
																href={
																	"/jobs/" +
																	encodeURIComponent(edge.via)
																}
															>
																{edge.via}
															</Link>
														) : (
															"—"
														)}
													</td>
												</tr>
											))}
										</tbody>
									</table>
								</div>
							</details>
						</>
					) : (
						<p className="text-muted">
							No relationships returned for this dataset and depth.
						</p>
					)}
					{note}
				</>
			)}
		</div>
	);
}
