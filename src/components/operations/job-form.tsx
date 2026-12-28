"use client";

import { SampleTag, Tag } from "@/components/portal/tag";
import { describeCron } from "@/lib/cron";
import type { JobSchemas } from "@/lib/operations-api";
import type { CatalogSummary } from "@/lib/types";
import {
	isSixHourly,
	isWeekly,
	type JobForm,
	type JobInput,
	NAME_PREFIX,
	SCHEDULES,
} from "./job-draft";
import { KIND_LABEL, SQL_TYPE, type TaskType } from "./job-types";
import { FormField } from "./record-form";

export function TypeCards({
	types,
	value,
	fromSchemas,
	onChange,
}: {
	types: readonly TaskType[];
	value: string | null;
	fromSchemas: boolean;
	onChange: (name: string) => void;
}) {
	return (
		<>
			<header>
				<h3 aria-level={2}>Choose a job type</h3>
				<span className="muted flex items-center gap-2">
					{fromSchemas ? null : (
						<SampleTag what="The task types of the design. The list of the Morax schemas is read when workflow records are on." />
					)}
					{types.length} task types from morax
				</span>
			</header>
			<div className="pb pb-0!">
				<div className="types">
					{types.map((type) => (
						<button
							key={type.name}
							type="button"
							className="type"
							aria-pressed={type.name === value}
							onClick={() => onChange(type.name)}
						>
							<b>{type.name}</b>
							<span>
								{type.title}. {type.text}
							</span>
							<span>
								<Tag>{KIND_LABEL[type.kind]}</Tag>
							</span>
						</button>
					))}
				</div>
			</div>
		</>
	);
}

const LOAD_METHODS = [
	["REPLACE_PARTITION", "Replace one partition"],
	["REPLACE", "Replace all"],
	["EXCHANGE", "Atomic swap via staging"],
	["MERGE", "Upsert ReplacingMergeTree"],
	["APPEND", "Append (needs a dedup token)"],
];
const HOOKS = [
	["sensor", "ch-sensor", "wait for upstream data"],
	["expect", "ch-expectations", "check quality after writing"],
	["kafka", "ch-publish-kafka", "announce completion to Kafka"],
] as const;

export interface FormProps {
	form: JobForm;
	/** The catalog, or undefined while or because it could not be read. */
	tables: CatalogSummary[] | undefined;
	catalogFailed: boolean;
	schemas: JobSchemas | undefined;
	folder: string;
	onChange: (change: Partial<JobInput>) => void;
}

function SourceField({ form, tables, catalogFailed, onChange }: FormProps) {
	const source = tables?.find((table) => table.id === form.source);
	const reach = form.type.name === SQL_TYPE ? "reach gold" : "go out";
	return (
		<FormField
			label="Source table (from the catalog)"
			note={
				catalogFailed ? (
					"Catalog unavailable. No datasets are substituted."
				) : source?.has_pii ? (
					<span className="text-warn">
						The source has PII columns. PII columns must not {reach}.
					</span>
				) : source?.has_pii === false ? (
					"The catalog marks no PII in this table."
				) : source ? (
					"The catalog does not say whether this table has PII columns."
				) : null
			}
		>
			{(id) => (
				<select
					id={id}
					value={form.source}
					onChange={(e) => onChange({ source: e.target.value })}
				>
					{form.source ? null : <option value="">Select a catalog table</option>}
					{form.source && !source ? <option>{form.source}</option> : null}
					{tables?.map((table) => (
						<option key={table.id}>{table.id}</option>
					))}
				</select>
			)}
		</FormField>
	);
}

function ScheduleField({ form, onChange }: FormProps) {
	if (form.live)
		return (
			<FormField
				label="Cron interval"
				note={
					describeCron(form.cron) ??
					(form.cron ? "Stored as you typed it." : "Five fields, for example 0 22 * * *")
				}
			>
				{(id) => (
					<input
						id={id}
						value={form.cron}
						placeholder="0 22 * * *"
						onChange={(e) => onChange({ cron: e.target.value })}
					/>
				)}
			</FormField>
		);
	return (
		<FormField
			label="Schedule (stored as cron UTC)"
			note={`The data window follows the schedule: ${
				isWeekly(form.cron)
					? "last full week"
					: isSixHourly(form.cron)
						? "previous 6 hours"
						: "yesterday"
			}.`}
		>
			{(id) => (
				<select
					id={id}
					value={form.cron}
					onChange={(e) => onChange({ cron: e.target.value })}
				>
					{SCHEDULES.map(([cron, name]) => (
						<option key={cron} value={cron}>
							{name}
						</option>
					))}
				</select>
			)}
		</FormField>
	);
}

/** Target table and load method: `ch-sql` has its own fields for them. */
function SqlFields({ form, onChange }: FormProps) {
	const good = NAME_PREFIX.test(form.target.split(".")[1] ?? "");
	return (
		<>
			<FormField
				label="Target table"
				note={
					!form.target ? (
						"database.table"
					) : good ? (
						<span className="text-ok">
							Naming is valid: tier only in the database name, shape in the prefix.
						</span>
					) : (
						<span className="text-bad">
							The table prefix must be detail_, dimension_, summary_, or federated_.
						</span>
					)
				}
			>
				{(id) => (
					<input
						id={id}
						value={form.target}
						onChange={(e) => onChange({ target: e.target.value })}
					/>
				)}
			</FormField>
			<FormField
				label="LOAD_METHOD"
				note="MERGE needs the version column _ingest_ts. The pilot runner does not support the others yet, so they cannot be chosen."
			>
				{(id) => (
					<select
						id={id}
						value={form.load}
						onChange={(e) => onChange({ load: e.target.value })}
					>
						{form.load ? null : (
							<option value="">Select how the table is written</option>
						)}
						{LOAD_METHODS.map(([name, text]) => (
							<option
								key={name}
								value={name}
								disabled={!["MERGE", "APPEND"].includes(name)}
							>
								{name} · {text}
							</option>
						))}
					</select>
				)}
			</FormField>
		</>
	);
}

/** Keys of `task.config`, as the type or its schema names them. */
function ConfigFields({ form, onChange }: FormProps) {
	return form.type.fields.map((field) => (
		<FormField key={field.key} label={field.key} note={field.label} full={field.wide}>
			{(id) => (
				<input
					id={id}
					value={form.config[field.key]}
					placeholder={form.live ? field.example.replaceAll("$ns", "domain") : undefined}
					onChange={(e) =>
						onChange({ config: { [form.type.name]: { [field.key]: e.target.value } } })
					}
				/>
			)}
		</FormField>
	));
}

/** What a record needs and the design's preview sets by itself. */
function RecordFields({ form, schemas, folder, onChange }: FormProps) {
	return (
		<>
			<FormField label="Database folder" note="The folder of the job in Morax.">
				{(id) => (
					<select
						id={id}
						value={folder}
						onChange={(e) => onChange({ folder: e.target.value })}
					>
						<option value="">Select a source-defined database</option>
						{(schemas?.databases[form.namespace] ?? []).map((name) => (
							<option key={name}>{name}</option>
						))}
					</select>
				)}
			</FormField>
			<FormField label="Start date" note="Must be in the past.">
				{(id) => (
					<input
						id={id}
						type="date"
						value={form.start}
						onChange={(e) => onChange({ start: e.target.value })}
					/>
				)}
			</FormField>
			<FormField label="Task version" note="The version of the task type, for example 1.">
				{(id) => (
					<input
						id={id}
						value={form.version}
						onChange={(e) => onChange({ version: e.target.value })}
					/>
				)}
			</FormField>
			<FormField label="Window size" note="How much data one run reads, for example 1d.">
				{(id) => (
					<input
						id={id}
						value={form.window}
						onChange={(e) => onChange({ window: e.target.value })}
					/>
				)}
			</FormField>
		</>
	);
}

/** Step 2: the input of the chosen type. */
export function InputFields(props: FormProps) {
	const { form, onChange } = props;
	const isSql = form.type.name === SQL_TYPE;
	const unknownWriter =
		form.live &&
		props.tables?.some((table) => table.id === form.source && !table.producer) === true;
	return (
		<div className="form">
			<FormField
				label="Job name"
				note={
					form.live
						? form.type.output
							? "database.table. Empty uses the target table."
							: "database.name or namespace.name"
						: null
				}
			>
				{(id) => (
					<input
						id={id}
						value={form.name}
						onChange={(e) => onChange({ name: e.target.value })}
					/>
				)}
			</FormField>
			<ScheduleField {...props} />
			{form.type.source ? <SourceField {...props} /> : null}
			{isSql ? <SqlFields {...props} /> : null}
			<ConfigFields {...props} />
			<FormField
				label={form.live ? "Owner" : "Owner / custodian / steward"}
				note={
					form.live
						? "The team or person that owns this job."
						: "Required for a new table."
				}
			>
				{(id) => (
					<input
						id={id}
						value={form.owner}
						onChange={(e) => onChange({ owner: e.target.value })}
					/>
				)}
			</FormField>
			{isSql ? (
				<FormField
					label="Dependency type"
					note={
						form.dependency === "http"
							? "HTTP parameters use dvalin window macros, for example {{.DSTART}}, as in the morax samples."
							: unknownWriter
								? "The catalog knows no job that writes this source, so no dependency is added."
								: "The source is picked from the catalog."
					}
				>
					{(id) => (
						<select
							id={id}
							value={form.dependency}
							onChange={(e) =>
								onChange({ dependency: e.target.value as JobForm["dependency"] })
							}
						>
							<option value="internal">Internal job</option>
							<option value="table">Table from another job</option>
							<option value="http">HTTP endpoint</option>
						</select>
					)}
				</FormField>
			) : null}
			<fieldset className="field m-0 border-0 p-0">
				<legend className="sr-only">Hook</legend>
				<span aria-hidden="true" style={{ lineHeight: "normal" }}>
					Hook
				</span>
				<div className="grid gap-1">
					{HOOKS.map(([key, name, text]) => (
						<label key={key} className="flex items-center gap-1.5">
							<input
								type="checkbox"
								className="m-0.75 ml-1"
								checked={form.hooks[key]}
								onChange={(e) =>
									onChange({ hooks: { ...form.hooks, [key]: e.target.checked } })
								}
							/>
							<span className="mono">{name}</span>
							<span className="muted">{text}</span>
						</label>
					))}
				</div>
			</fieldset>
			<FormField
				label="Channel for failure alerts"
				note="Empty uses the namespace default channel."
			>
				{(id) => (
					<input
						id={id}
						value={form.notify}
						placeholder={`#${form.namespace}-alerts`}
						onChange={(e) => onChange({ notify: e.target.value })}
					/>
				)}
			</FormField>
			<FormField
				label="Data retention"
				note="TTL is a written decision in the table definition, never blank."
			>
				{(id) => <input id={id} readOnly value="Set in the table definition" />}
			</FormField>
			{form.live ? <RecordFields {...props} /> : null}
		</div>
	);
}
