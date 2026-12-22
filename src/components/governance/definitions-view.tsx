"use client";

import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { Tag } from "@/components/catalog/badges";
import { Breakable } from "@/components/ui/breakable";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { specsApi } from "@/lib/api";
import { useShowExamples } from "@/lib/show-examples";
import { useUrlFilters, useUrlSearch } from "@/lib/use-url-filters";
import { Empty, LoadError, PageHeader } from "./shared";

export function DefinitionsHeader() {
	return (
		<PageHeader title="Table definitions">
			Resource specifications declared in Morax (tables, views, databases), read-only. A
			change to a definition is a merge request to Morax, not an edit here.
		</PageHeader>
	);
}

export function DefinitionsView() {
	const { get, set } = useUrlFilters();
	const [search, setSearch] = useUrlSearch();
	const namespace = get("namespace");
	const kind = get("kind");
	const [storedExample, setStoredExample] = useShowExamples();
	// A link that states it wins; otherwise the reader's own choice applies.
	const includeExample = get("examples") === "true" || storedExample;

	const { data, isPending, isError, error, refetch } = useQuery({
		queryKey: ["definitions", { includeExample }],
		queryFn: () => specsApi.definitions({ includeExample }),
	});

	const namespaces = useMemo(
		() =>
			[...new Set([...(data ?? []).map((row) => row.namespace), namespace])]
				.filter(Boolean)
				.sort(),
		[data, namespace],
	);
	const kinds = useMemo(
		() => [...new Set([...(data ?? []).map((row) => row.kind), kind])].filter(Boolean).sort(),
		[data, kind],
	);

	const filtered = useMemo(() => {
		const query = search.trim().toLowerCase();
		return (data ?? []).filter((row) => {
			if (namespace && row.namespace !== namespace) return false;
			if (kind && row.kind !== kind) return false;
			if (!query) return true;
			return [row.id, row.owner, row.engine ?? "", row.source_path].some((value) =>
				value.toLowerCase().includes(query),
			);
		});
	}, [data, namespace, kind, search]);

	return (
		<div className="flex flex-col gap-5">
			<DefinitionsHeader />

			<div className="flex flex-wrap items-center gap-3">
				<div className="flex min-w-56 flex-1 items-center gap-2 rounded-md border border-line bg-surface px-3 py-2">
					<Search size={16} className="text-muted" />
					<input
						aria-label="Search definitions"
						className="w-full bg-transparent text-sm text-ink outline-none"
						placeholder="Search definitions, owners or engines…"
						value={search}
						onChange={(event) => setSearch(event.target.value)}
					/>
				</div>
				<select
					aria-label="Filter namespace"
					className="rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink"
					value={namespace}
					onChange={(event) => set({ namespace: event.target.value })}
				>
					<option value="">All namespaces</option>
					{namespaces.map((value) => (
						<option key={value} value={value}>
							{value}
						</option>
					))}
				</select>
				<select
					aria-label="Filter kind"
					className="rounded-md border border-line bg-surface px-3 py-2 text-sm text-ink"
					value={kind}
					onChange={(event) => set({ kind: event.target.value })}
				>
					<option value="">All kinds</option>
					{kinds.map((value) => (
						<option key={value} value={value}>
							{value}
						</option>
					))}
				</select>
				<label className="flex items-center gap-2 text-sm text-muted">
					<input
						type="checkbox"
						checked={includeExample}
						onChange={(event) => {
							setStoredExample(event.target.checked);
							set({
								examples: event.target.checked ? "true" : "",
								namespace: "",
								kind: "",
							});
						}}
					/>
					Include examples
				</label>
			</div>

			{isPending ? (
				<LoadingSkeleton label="Loading Morax definitions..." />
			) : isError ? (
				<LoadError
					title="Unable to load table definitions"
					error={error}
					onRetry={() => void refetch()}
				/>
			) : filtered.length === 0 ? (
				<Empty title="No definitions found">Try changing your search or filters.</Empty>
			) : (
				<div className="data-scroll rounded-lg border border-line bg-surface">
					<table aria-label="Table definitions" className="w-full text-left text-sm">
						<thead className="border-b border-line text-accent">
							<tr>
								<th className="px-4 py-3 font-medium">Definition</th>
								<th className="px-4 py-3 font-medium">Kind</th>
								<th className="px-4 py-3 font-medium">Namespace</th>
								<th className="px-4 py-3 font-medium">Engine</th>
								<th className="px-4 py-3 font-medium">Columns</th>
								<th className="px-4 py-3 font-medium">Declared</th>
							</tr>
						</thead>
						<tbody>
							{filtered.map((row) => (
								<tr key={row.id} className="border-b border-line last:border-0">
									<td className="px-4 py-3">
										<Link
											href={`/tables/${encodeURIComponent(row.id)}`}
											aria-label={row.id}
											className="font-mono font-medium text-accent break-words hover:underline"
										>
											<Breakable text={row.id} />
										</Link>
										<div className="mt-1 text-xs text-muted">
											{row.owner || "No owner declared"}
										</div>
									</td>
									<td className="px-4 py-3 text-ink">{row.kind}</td>
									<td className="px-4 py-3 text-ink">{row.namespace}</td>
									<td className="px-4 py-3 font-mono text-muted">
										{row.engine || "—"}
									</td>
									<td className="px-4 py-3 text-muted">{row.column_count}</td>
									<td className="px-4 py-3">
										<div className="flex flex-wrap gap-1">
											{row.pii_classification ? (
												<Tag
													tone={
														row.pii_classification === "none"
															? "neutral"
															: "warn"
													}
												>
													pii: {row.pii_classification}
												</Tag>
											) : null}
											{row.has_contract ? (
												<Tag tone="info">contract</Tag>
											) : null}
											{row.example ? <Tag>example</Tag> : null}
										</div>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}

			{!isPending && !isError && (
				<p className="text-xs text-muted">
					Showing {filtered.length} of {data?.length ?? 0} Morax definitions
				</p>
			)}
		</div>
	);
}
