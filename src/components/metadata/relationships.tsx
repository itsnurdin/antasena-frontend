import Link from "next/link";
import { Tag } from "@/components/catalog/badges";
import { Breakable } from "@/components/ui/breakable";
import { datasetHref, type OntologyRelationship } from "@/lib/metadata-types";

export function DatasetLink({ id }: { id: string | null }) {
	return id ? (
		<Link
			aria-label={id}
			className="wrap-break-word font-mono text-[12px] text-accent underline decoration-line underline-offset-4 hover:decoration-hl"
			href={datasetHref(id)}
		>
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
		<div className="overflow-x-auto">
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
								<b className="font-mono text-[12px]">{r.name}</b>
								<p className="mt-1 text-muted">
									{r.enforced_by ?? "Enforcement not declared"}
								</p>
							</td>
							<td>
								<DatasetLink id={r.source_table} />
								<div className="text-muted">↓</div>
								<DatasetLink id={r.target_table} />
							</td>
							<td>
								<span className="font-mono text-[11px]">
									{r.cardinality ?? "Unresolved cardinality"}
								</span>
								<p className="mt-1 font-mono text-[11px]">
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
									<p className="mt-1 max-w-52 text-[11px] text-muted">
										{r.message}
									</p>
								)}
							</td>
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}
