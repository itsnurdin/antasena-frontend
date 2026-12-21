"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { accessDeniedMessage, isRetryable } from "@/lib/access-error";
import { catalogApi } from "@/lib/api";
import { LineageGraph } from "./lineage-graph";

export function LineageTab({ id, onOpen }: { id: string; onOpen: (id: string) => void }) {
	const [depth, setDepth] = useState(3);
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

	return (
		<div className="space-y-3">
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
			{query.isPending && <output className="text-muted">Loading lineage…</output>}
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
					{canFollowJobs && (
						<p className="text-sm font-semibold">Preview of declared definitions</p>
					)}
					{lineage.status === "partial" && (
						<output>Partial lineage within this depth.</output>
					)}
					{lineage.status === "unavailable" ? (
						<output>Service lineage unavailable</output>
					) : lineage.edges.length ? (
						<>
							<LineageGraph lineage={lineage} onOpen={onOpen} />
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
					<p className="text-xs text-muted">{lineage.note}</p>
				</>
			)}
		</div>
	);
}
