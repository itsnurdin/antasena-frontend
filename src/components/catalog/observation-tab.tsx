"use client";

import { useQuery } from "@tanstack/react-query";
import { ApiError, catalogApi, metadataApi } from "@/lib/api";

export function ObservationTab({ id, kind }: { id: string; kind: "quality" | "usage" | "access" }) {
	const query = useQuery({
		queryKey: ["observations", id, kind],
		queryFn: () => catalogApi.observations(id, kind),
		refetchInterval: 30_000,
	});
	const declared = useQuery({
		queryKey: ["dataset-metadata", id],
		queryFn: () => metadataApi.dataset(id),
		enabled: kind === "quality",
	});
	const data = query.data;
	const columns = [...new Set((data?.rows ?? []).flatMap((row) => Object.keys(row)))];
	function value(key: string, raw: unknown) {
		if (raw === null || raw === undefined) return "Not supplied";
		if (key === "timestamp_ms" && typeof raw === "number") return new Date(raw).toISOString();
		return typeof raw === "object" ? JSON.stringify(raw) : String(raw);
	}
	return (
		<section className="space-y-3" aria-label={`${kind} observations`}>
			<h3 className="font-semibold">
				{kind === "access"
					? "Observed grant inventory"
					: kind === "usage"
						? "Observed usage"
						: "Measured quality results"}
			</h3>
			{query.isPending && <output>Reading configured provider…</output>}
			{query.isError && (
				<p role="alert">
					{query.error instanceof ApiError && query.error.status === 403
						? "Not authorized to read this observation."
						: "Observation provider unavailable. No preview measurements are substituted."}
				</p>
			)}
			{data && (
				<>
					{data.status === "not_configured" && (
						<p>{kind[0].toUpperCase() + kind.slice(1)} not configured</p>
					)}
					<p>{data.message}</p>
					<p className="text-xs text-muted">
						{data.source} · {data.status} · read at{" "}
						{new Date(data.observed_at).toISOString()}
					</p>
					{data.limitations.map((text) => (
						<p key={text} className="text-xs text-muted">
							{text}
						</p>
					))}
					{data.rows.length > 0 && (
						<div className="overflow-x-auto">
							<table className="w-full text-left text-xs">
								<thead>
									<tr>
										{columns.map((c) => (
											<th className="border-b border-line p-2" key={c}>
												{c.replaceAll("_", " ")}
											</th>
										))}
									</tr>
								</thead>
								<tbody>
									{data.rows.map((row, index) => (
										<tr key={JSON.stringify(row) + String(index)}>
											{columns.map((c) => (
												<td className="border-b border-line p-2" key={c}>
													{value(c, row[c])}
												</td>
											))}
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}
				</>
			)}
			<button
				type="button"
				className="rounded border border-line px-3 py-1 text-xs"
				onClick={() => query.refetch()}
			>
				Refresh observations
			</button>
			{kind === "quality" && declared.data?.contract && (
				<section>
					<h3>Declared quality configuration</h3>
					<p>These are definitions, not measured results.</p>
					<pre className="overflow-auto text-xs">
						{JSON.stringify(declared.data.contract.quality, null, 2)}
					</pre>
				</section>
			)}
		</section>
	);
}
