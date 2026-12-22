"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { Tag } from "@/components/catalog/badges";
import { Breakable } from "@/components/ui/breakable";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { specsApi } from "@/lib/api";
import { Empty, LoadError, PageHeader } from "./shared";

export function ContractsView() {
	const { data, isPending, isError, error, refetch } = useQuery({
		queryKey: ["contracts"],
		queryFn: () => specsApi.contracts(),
	});

	return (
		<div className="flex flex-col gap-5">
			<PageHeader title="Data contracts">
				The contract.yaml files declared next to Morax resources: version, status, SLA and
				the quality rules a ch-expectations hook reads. Read-only; a change is a merge
				request to Morax.
			</PageHeader>
			{isPending ? (
				<LoadingSkeleton label="Loading data contracts..." />
			) : isError ? (
				<LoadError
					title="Unable to load data contracts"
					error={error}
					onRetry={() => void refetch()}
				/>
			) : data.length === 0 ? (
				<Empty title="No data contracts declared">
					Morax has no contract.yaml under resources/.
				</Empty>
			) : (
				<div className="overflow-x-auto rounded-lg border border-line bg-surface">
					<table aria-label="Data contracts" className="w-full text-left text-sm">
						<thead className="border-b border-line text-accent">
							<tr>
								<th className="px-4 py-3 font-medium">Dataset</th>
								<th className="px-4 py-3 font-medium">Version</th>
								<th className="px-4 py-3 font-medium">Status</th>
								<th className="px-4 py-3 font-medium">Effective from</th>
								<th className="px-4 py-3 font-medium">Declared checks</th>
								<th className="px-4 py-3 font-medium">Read by</th>
							</tr>
						</thead>
						<tbody>
							{data.map((row) => (
								<tr
									key={row.dataset}
									className="border-b border-line align-top last:border-0"
								>
									<td className="px-4 py-3">
										<Link
											href={`/contracts/${encodeURIComponent(row.dataset)}`}
											className="font-mono font-medium text-accent hover:underline"
										>
											{row.dataset}
										</Link>
										<div className="mt-1 max-w-md text-xs text-muted">
											{row.description}
										</div>
									</td>
									<td className="whitespace-nowrap px-4 py-3 font-mono text-ink">
										{row.version || "—"}
									</td>
									<td className="px-4 py-3">
										<Tag tone={row.status === "active" ? "ok" : "neutral"}>
											{row.status ?? "not stated"}
										</Tag>
									</td>
									<td className="whitespace-nowrap px-4 py-3 text-muted">
										{row.effective_from ?? "—"}
									</td>
									<td className="px-4 py-3 text-muted">{row.check_count}</td>
									<td className="px-4 py-3 font-mono text-xs text-muted">
										{row.enforced_by.length ? (
											<Breakable text={row.enforced_by.join(", ")} />
										) : (
											"no visible hook"
										)}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
		</div>
	);
}
