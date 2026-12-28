"use client";

import { useState } from "react";
import { SampleTag, Tag } from "@/components/portal/tag";
import { sampleOnly } from "@/components/portal/toast";
import {
	COLUMN_TYPES,
	type DraftColumn,
	type DraftTable,
	draftTable,
	ENGINES,
	isReplacing,
	resourceChecks,
	resourceYaml,
} from "@/lib/sample/governance";
import { CheckLines } from "./check-list";
import { Yaml } from "./yaml";

/** `value` first when the list does not know it, so a select never changes what it was given. */
const offered = (options: string[], value: string) =>
	(options.includes(value) ? options : [value, ...options]).map((option) => (
		<option key={option}>{option}</option>
	));

/** Writes an example resource.yaml. It stays in this page: nothing is stored or sent. */
export function NewTableForm({ namespace }: { namespace: string | null }) {
	const start = draftTable(namespace);
	const [table, setTable] = useState<DraftTable>(start.table);
	const change = (part: Partial<DraftTable>) => setTable((old) => ({ ...old, ...part }));
	const changeColumn = (key: number, part: Partial<DraftColumn>) =>
		change({
			columns: table.columns.map((item) => (item.key === key ? { ...item, ...part } : item)),
		});
	const checks = resourceChecks(table);
	const problems = checks.filter(([state]) => state === "bad").length;

	const text = (
		id: string,
		label: string,
		key: "name" | "description" | "version" | "orderBy" | "partitionBy" | "ttl",
		{ hint, full, disabled }: { hint?: string; full?: boolean; disabled?: boolean } = {},
	) => (
		<div className={full ? "field full" : "field"}>
			<label htmlFor={id}>{label}</label>
			<input
				id={id}
				value={table[key]}
				disabled={disabled}
				aria-describedby={hint ? `${id}-hint` : undefined}
				onChange={(event) => change({ [key]: event.target.value })}
			/>
			{hint ? <small id={`${id}-hint`}>{hint}</small> : null}
		</div>
	);

	return (
		<section className="panel">
			<header>
				<h3 aria-level={2}>New table</h3>
				<SampleTag />
			</header>
			<div className="pb">
				<div className="form">
					<div className="field">
						<label htmlFor="new-table-database">Database</label>
						<select
							id="new-table-database"
							value={table.database}
							onChange={(event) => change({ database: event.target.value })}
						>
							{offered(start.databases, table.database)}
						</select>
					</div>
					{text("new-table-name", "Table name", "name")}
					{text("new-table-description", "Description", "description", { full: true })}
				</div>
				<h3 className="mt-4 mb-2">Columns</h3>
				<div className="tw">
					<table className="ctb" aria-label="Columns of the new table">
						<thead>
							<tr>
								<th scope="col">Name</th>
								<th scope="col">Type</th>
								<th scope="col">Comment</th>
								<th scope="col">PII</th>
								<th scope="col">
									<span className="vh">Actions</span>
								</th>
							</tr>
						</thead>
						<tbody>
							{table.columns.map((item, index) => (
								<tr key={item.key}>
									<td>
										<input
											className="mono"
											aria-label={`Column name ${index + 1}`}
											value={item.name}
											onChange={(event) =>
												changeColumn(item.key, { name: event.target.value })
											}
										/>
									</td>
									<td>
										<select
											aria-label={`Column type ${index + 1}`}
											value={item.type}
											onChange={(event) =>
												changeColumn(item.key, { type: event.target.value })
											}
										>
											{offered(COLUMN_TYPES, item.type)}
										</select>
									</td>
									<td>
										<input
											className="mono"
											aria-label={`Column comment ${index + 1}`}
											value={item.comment}
											onChange={(event) =>
												changeColumn(item.key, {
													comment: event.target.value,
												})
											}
										/>
									</td>
									<td>
										<input
											type="checkbox"
											aria-label={`Column ${index + 1} contains PII`}
											checked={item.pii}
											onChange={(event) =>
												changeColumn(item.key, {
													pii: event.target.checked,
												})
											}
										/>
									</td>
									<td>
										<button
											type="button"
											className="btn sm"
											aria-label={`Delete column ${item.name}`}
											onClick={() =>
												change({
													columns: table.columns.filter(
														(other) => other.key !== item.key,
													),
												})
											}
										>
											Delete
										</button>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
				<button
					type="button"
					className="btn sm mt-2.5 mb-4"
					onClick={() =>
						change({
							columns: [
								...table.columns,
								{
									key: Math.max(0, ...table.columns.map((item) => item.key)) + 1,
									name: `column_${table.columns.length + 1}`,
									type: "String",
									comment: "",
									pii: false,
								},
							],
						})
					}
				>
					Add column
				</button>
				<div className="form">
					<div className="field">
						<label htmlFor="new-table-engine">Engine</label>
						<select
							id="new-table-engine"
							value={table.engine}
							onChange={(event) => change({ engine: event.target.value })}
						>
							{offered(ENGINES, table.engine)}
						</select>
					</div>
					{text("new-table-version", "Version column", "version", {
						hint: "Required for Replacing.",
						disabled: !isReplacing(table.engine),
					})}
					{text("new-table-order", "ORDER BY", "orderBy", {
						hint: "The key cannot change once data exists.",
					})}
					{text("new-table-partition", "PARTITION BY", "partitionBy", {
						hint: "tuple() for small tables with no partitions.",
					})}
					{text("new-table-ttl", "TTL", "ttl", { full: true })}
				</div>
				<div className="mt-4">
					<CheckLines lines={checks} />
					<div className="my-3.5 flex flex-wrap items-center gap-2.5">
						<button
							type="button"
							className="btn pri"
							disabled={problems > 0}
							onClick={() => sampleOnly("Open resource MR")}
						>
							Open resource MR
						</button>
						{problems ? (
							<Tag tone="bad">{problems} to fix</Tag>
						) : (
							<Tag tone="ok">Ready to submit</Tag>
						)}
					</div>
					<h3 className="mb-2">resource.yaml</h3>
					<Yaml text={resourceYaml(table, namespace ?? "operations")} />
				</div>
			</div>
		</section>
	);
}
