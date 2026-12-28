import Link from "next/link";
import { Tag } from "@/components/catalog/badges";
import { Breakable } from "@/components/ui/breakable";
import { ScrollArea } from "@/components/ui/scroll-area";
import { datasetHref, type OntologyRelationship } from "@/lib/metadata-types";

export function DatasetLink({
	id,
	className = "link wrap-break-word",
}: {
	id: string | null;
	className?: string;
}) {
	return id ? (
		<Link aria-label={id} className={className} href={datasetHref(id)}>
			<Breakable text={id} />
		</Link>
	) : (
		<span className="text-muted">Unresolved table</span>
	);
}

export function Relationships({ rows }: { rows: OntologyRelationship[] }) {
	if (!rows.length)
		return (
			<p className="p-3 text-muted">
				No relationships are declared. Joins are never inferred.
			</p>
		);
	return (
		<ScrollArea label="Declared relationships, scrollable">
			<table className="metadata-table">
				<caption className="sr-only">Declared ontology relationships</caption>
				<thead>
					<tr>
						<th>Name</th>
						<th>From / to</th>
						<th>Cardinality / join</th>
						<th>Validation</th>
					</tr>
				</thead>
				<tbody>
					{rows.map((r) => (
						<tr key={r.id}>
							<td>
								<span className="font-medium">{r.name}</span>
								<p className="mt-1 text-xs text-muted">
									{r.enforced_by ?? "Enforcement not declared"}
								</p>
							</td>
							<td>
								<DatasetLink id={r.source_table} />
								<div className="text-muted">↓</div>
								<DatasetLink id={r.target_table} />
							</td>
							<td>
								<span>{r.cardinality ?? "Unresolved cardinality"}</span>
								<p className="mt-1 text-xs text-muted">
									{r.join.length
										? r.join
												.map(
													(j) =>
														`${j.source ?? "?"} = ${j.target ?? "?"}`,
												)
												.join(", ")
										: "Join columns unresolved"}
								</p>
							</td>
							<td>
								<Tag tone={r.state === "declared" ? "info" : "warn"}>
									{r.state === "declared" ? "Declared" : "Unresolved"}
								</Tag>
								{r.message && (
									<p className="mt-1 max-w-52 text-xs text-muted">{r.message}</p>
								)}
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</ScrollArea>
	);
}
