"use client";

import { useQuery } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { LoadError } from "@/components/ui/load-error";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LoadingSkeleton, Skeleton } from "@/components/ui/skeleton";
import { catalogApi } from "@/lib/api";

// The graph library is a fifth of the catalog's script, and only this tab draws with it.
const LineageGraph = dynamic(() => import("./lineage-graph").then((m) => m.LineageGraph), {
	ssr: false,
	loading: () => <Skeleton className="h-72 w-full" />,
});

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
			return (
				<Link className="link" href={`/jobs/${encodeURIComponent(nodeId)}`}>
					{nodeId}
				</Link>
			);
		}
		return (
			<button type="button" className="link" onClick={() => onOpen(nodeId)}>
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
						className="field"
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
					<button type="button" className="btn" onClick={() => setExpanded(true)}>
						Expand graph
					</button>
				) : null}
			</div>
			<dialog
				ref={dialog}
				aria-labelledby={dialogTitle}
				onClose={() => setExpanded(false)}
				className="m-auto w-[96vw] max-w-none overscroll-contain card p-3 text-ink backdrop:bg-black/60"
			>
				{expanded ? (
					<div className="space-y-2">
						<div className="flex items-center justify-between gap-3">
							<h2 id={dialogTitle} className="break-all">
								Lineage of {id}
							</h2>
							<button
								type="button"
								className="btn"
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
				<LoadError
					inPanel
					title="Lineage unavailable"
					subject="this lineage"
					error={query.error}
					message="Lineage could not be loaded."
					retryName="Retry lineage"
					onRetry={() => void query.refetch()}
				/>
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
								<ScrollArea label="Lineage relationships, scrollable">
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
																className="link"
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
								</ScrollArea>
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
