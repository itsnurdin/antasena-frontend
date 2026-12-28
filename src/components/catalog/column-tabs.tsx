"use client";

import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { Tag } from "@/components/portal/tag";
import { Breakable } from "@/components/ui/breakable";
import { ScrollArea } from "@/components/ui/scroll-area";
import { isNotFound } from "@/lib/access-error";
import { specsApi } from "@/lib/api";
import { formatBytes } from "@/lib/format";
import type { CatalogEntry } from "@/lib/types";
import { DriftTag } from "./badges";
import { count, None } from "./facts";

/** The catalog says only whether a table has PII. Which columns is in its Morax definition. */
function usePiiColumns(entry: CatalogEntry): (column: string) => ReactNode {
	// Without a classification the catalog also answers false, which nobody declared.
	const stated = entry.has_pii === false && entry.pii_classification !== null;
	const query = useQuery({
		queryKey: ["definition", entry.id],
		queryFn: () => specsApi.definition(entry.id),
		enabled: !stated,
		retry: false,
	});
	if (stated) return () => <None>-</None>;
	if (query.isPending) return () => <None>…</None>;
	if (query.isError) {
		const reason = isNotFound(query.error) ? "Not declared" : "Could not load";
		return () => <None>{reason}</None>;
	}
	const { pii_columns: declared, columns = [] } = query.data;
	const names = new Set([
		...declared,
		...columns
			.filter((column) => column.labels.some((label) => label.toLowerCase() === "pii"))
			.map((column) => column.name),
	]);
	// Unless the table is said to hold no PII, a dash would call each column safe.
	if (names.size === 0 && (entry.has_pii || query.data.pii_classification !== "none"))
		return () => <None>Not declared</None>;
	return (column) => (names.has(column) ? <Tag tone="warn">PII</Tag> : <None>-</None>);
}

export function ColumnsTab({ entry }: { entry: CatalogEntry }) {
	const pii = usePiiColumns(entry);
	if (entry.columns.length === 0)
		return <p className="muted">This spec does not declare columns.</p>;
	const { live } = entry;
	const undeclared = entry.columns.some((column) => !column.declared_type && column.live_type);
	return (
		<>
			<ScrollArea label="Columns" className="tw">
				<table>
					<thead>
						<tr>
							<th scope="col">Column</th>
							<th scope="col">Type</th>
							<th scope="col">Description</th>
							<th scope="col">PII</th>
						</tr>
					</thead>
					<tbody>
						{entry.columns.map((column) => (
							<tr key={column.name}>
								<td className="mono">
									<Breakable text={column.name} />
								</td>
								<td className="mono muted">
									{column.declared_type || column.live_type || "-"}
								</td>
								<td>{column.comment || <None>-</None>}</td>
								<td>{pii(column.name)}</td>
							</tr>
						))}
					</tbody>
				</table>
			</ScrollArea>
			<p className="muted mt-2.5">
				{live.rows === null ? "Row count not measured" : `${count(live.rows)} rows`}
				{live.bytes === null ? "" : ` · ${formatBytes(live.bytes)}`} · Names, types and
				descriptions as declared in Morax.
				{undeclared ? " Types not declared in Morax are read from ClickHouse." : ""} Column
				values are never shown here.
			</p>
		</>
	);
}

export function DriftTab({ entry }: { entry: CatalogEntry }) {
	if (!entry.live.exists)
		return (
			<p className="muted">
				Live column comparison is unavailable; physical table existence has not been
				verified.
			</p>
		);
	const compared =
		entry.columns.length > 0 && entry.columns.every((column) => column.drift === "ok");
	return (
		<>
			<div className="mb-2.5">
				{entry.drift_count ? (
					<Tag tone="warn">
						{entry.drift_count} {entry.drift_count === 1 ? "difference" : "differences"}{" "}
						found
					</Tag>
				) : compared ? (
					<Tag tone="ok">Spec and ClickHouse match for these columns</Tag>
				) : (
					<Tag>Column comparison incomplete</Tag>
				)}
			</div>
			<ScrollArea label="Column comparison" className="tw">
				<table>
					<thead>
						<tr>
							<th scope="col">Column</th>
							<th scope="col">Spec (Morax)</th>
							<th scope="col">Live (ClickHouse)</th>
							<th scope="col">Status</th>
						</tr>
					</thead>
					<tbody>
						{entry.columns.map((column) => (
							<tr key={column.name}>
								<td className="mono">
									<Breakable text={column.name} />
								</td>
								<td className="mono muted">{column.declared_type || "-"}</td>
								<td className="mono muted">{column.live_type ?? "-"}</td>
								<td>
									<DriftTag status={column.drift} />
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</ScrollArea>
			<p className="muted mt-2">
				The spec is the intent, ClickHouse is the reality. Differences are flagged, not
				fixed automatically. Fix them with a merge request in Morax.
			</p>
		</>
	);
}
