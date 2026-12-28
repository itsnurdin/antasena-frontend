"use client";

import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { PageHead } from "@/components/portal/page-head";
import { SampleTag, Tag } from "@/components/portal/tag";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { catalogApi, specsApi } from "@/lib/api";
import { useNamespace } from "@/lib/namespace";
import { operationsApi, type Session } from "@/lib/operations-api";
import { inventoryQuery, jobsQuery } from "@/lib/queries";
import { useStepFocus } from "@/lib/step-focus";
import { type Check, checkJob } from "./job-checks";
import {
	assetFiles,
	assetsOf,
	domainOf,
	fillForm,
	type JobInput,
	jobFiles,
	jobName,
	readSpec,
	type SourceTable,
	specFile,
	tierOf,
} from "./job-draft";
import { FileEditor } from "./job-editor";
import { InputFields, TypeCards } from "./job-form";
import { SubmitStep } from "./job-submit";
import { KIND_LABEL, TASK_TYPES, typesFromSchemas } from "./job-types";
import { can, DISABLED_MESSAGE, useRecordDraft, useSessionQuery } from "./records";

/** A job loaded from Morax: the editor starts from its files instead of the form. */
interface Loaded {
	id: string;
	type: string;
	folder: string;
	files: Record<string, string>;
}

const emptyInput = (live: boolean, source?: string): JobInput => ({
	hooks: { sensor: !live, expect: !live, kafka: false },
	config: {},
	source,
});

/** What the form knows about the chosen source: its columns and which hold personal data. */
function useSource(id: string, producer: string | null, hasPii: boolean | null | undefined) {
	const table = useQuery({
		queryKey: ["table", id],
		queryFn: () => catalogApi.table(id),
		enabled: Boolean(id),
		retry: false,
	});
	const definition = useQuery({
		queryKey: ["definition", id],
		queryFn: () => specsApi.definition(id),
		enabled: Boolean(id) && hasPii !== false,
		retry: false,
	});
	const source: SourceTable | null = id
		? {
				id,
				producer,
				columns:
					table.data?.columns.map((column) => ({
						name: column.name,
						type: column.declared_type || column.live_type || "",
					})) ?? null,
				pii: hasPii === false ? [] : (definition.data?.pii_columns ?? null),
			}
		: null;
	return { source, loading: table.isLoading || definition.isLoading };
}

function JobWizard({ session }: { session: Session }) {
	const live = session.workflows_enabled === true;
	const params = useSearchParams();
	const wantedJob = params.get("job") ?? "";
	const { current } = useNamespace();
	const [namespace, setNamespace] = useState(current ?? session.namespaces?.[0] ?? "");
	const [step, setStep] = useState(1);
	const bar = useStepFocus<HTMLDivElement>(step);
	const [typeName, setTypeName] = useState<string | null>(null);
	const [input, setInput] = useState(() => emptyInput(live, params.get("source") ?? undefined));
	const [loaded, setLoaded] = useState<Loaded | null>(null);
	const [files, setFiles] = useState<Record<string, string> | null>(null);
	const [file, setFile] = useState("");
	const [checks, setChecks] = useState<Check[] | null>(null);
	const [title, setTitle] = useState<string>();
	const [justification, setJustification] = useState<string>();
	const [jobId, setJobId] = useState(wantedJob);

	const schemas = useQuery({
		queryKey: ["job-schemas"],
		queryFn: operationsApi.schemas,
		enabled: live,
	});
	const inventory = useQuery(inventoryQuery({ includeExample: false }));
	const jobs = useQuery(jobsQuery(false));
	const tables = inventory.isError ? undefined : inventory.data?.items;

	const types = schemas.data ? typesFromSchemas(schemas.data.tasks) : live ? [] : TASK_TYPES;
	const type =
		types.find((item) => item.name === (loaded?.type ?? typeName)) ??
		(loaded ? typesFromSchemas({ [loaded.type]: {} })[0] : null);
	const example = tables?.find(
		(table) => table.namespace === namespace && tierOf(table.database) === "silver",
	);
	const form = fillForm(input, type ?? TASK_TYPES[0], namespace, live, example?.id ?? "");
	const summary = tables?.find((table) => table.id === form.source);
	const { source, loading } = useSource(
		type?.source ? form.source : "",
		summary?.producer ?? null,
		summary?.has_pii,
	);
	const [database, table] = jobName(form);
	const folders = schemas.data?.databases[namespace] ?? [];
	const folder = loaded?.folder ?? input.folder ?? (folders.includes(database) ? database : "");

	const allowed =
		live &&
		!schemas.isError &&
		Boolean(schemas.data?.namespaces.includes(namespace)) &&
		can(session, "job:submit", namespace);
	const shownTitle =
		title ??
		(loaded
			? `change ${loaded.id}`
			: [domainOf(database), `add ${table}`].filter(Boolean).join(": "));
	const shownText =
		justification ??
		(live
			? ""
			: `Adds job ${database}.${table} (${type?.name}), schedule ${form.cron}. Requested via Antasena.`);
	const record = useRecordDraft({
		allowed,
		guard: live,
		draft: () => ({
			kind: "job",
			namespace,
			title: shownTitle,
			justification: shownText,
			spec: readSpec(files?.[specFile(true)] ?? ""),
			assets: assetsOf(files ?? {}),
			dataset: null,
			scope: "read",
			proposed_change: "",
			intent: loaded ? "modify" : "create",
			placement_database: folder || null,
		}),
	});

	function show(next: Record<string, string> | null) {
		setFiles(next);
		setFile(next ? (Object.keys(next)[0] ?? "") : "");
		setChecks(null);
	}
	function startOver(name: string) {
		setNamespace(name);
		setStep(1);
		setTypeName(null);
		setInput(emptyInput(live));
		setLoaded(null);
		setTitle(undefined);
		setJustification(undefined);
		show(null);
		record.reset();
	}
	/** Any input that changes drops the old files and the old check. */
	function change(part: Partial<JobInput>) {
		setInput((old) => {
			const config = { ...old.config };
			for (const [name, values] of Object.entries(part.config ?? {}))
				config[name] = { ...config[name], ...values };
			return { ...old, ...part, config };
		});
		show(null);
		record.edited();
	}
	function open(next: number) {
		if (next === 3 && !files) show(jobFiles(form, source));
		setStep(next);
	}
	function load() {
		void record.attempt(async () => {
			const job = await operationsApi.jobSource(jobId.trim());
			const task = job.spec.task as { name?: unknown } | undefined;
			const next = {
				[specFile(true)]: JSON.stringify(job.spec, null, 2),
				...assetFiles(job.assets),
			};
			setNamespace(job.namespace);
			setLoaded({
				id: jobId.trim(),
				type: typeof task?.name === "string" ? task.name : "",
				folder: job.placement_database,
				files: next,
			});
			setTitle(undefined);
			show(next);
			setStep(3);
			record.reset();
		});
	}

	// The menu decides the namespace until something is typed; a draft then keeps its own.
	const follows = !record.dirty && !loaded && !record.saved;
	// biome-ignore lint/correctness/useExhaustiveDependencies: only a new choice in the menu starts over.
	useEffect(() => {
		if (follows && current && current !== namespace) startOver(current);
	}, [current, follows]);

	const passed = Boolean(checks && (live || checks.every((check) => check.state !== "bad")));
	const reachable = [!loaded, !loaded && Boolean(type), Boolean(files), Boolean(files) && passed];
	const blocked =
		!live || allowed || schemas.isPending
			? ""
			: schemas.isError
				? "Morax job schemas unavailable or unauthorized."
				: `You cannot submit jobs in ${namespace || "any namespace"}. Choose another namespace in the menu.`;
	const verify = () => {
		if (!files || !type) return;
		setChecks(
			checkJob({
				files,
				live,
				type,
				changing: Boolean(loaded),
				known: {
					tables: tables ? new Map(tables.map((t) => [t.id, t.has_pii])) : null,
					outputs: jobs.data
						? new Set(jobs.data.flatMap((job) => (job.output ? [job.output] : [])))
						: null,
					pii: new Map(source?.pii ? [[source.id, source.pii]] : []),
				},
			}),
		);
	};

	return (
		<>
			<PageHead
				title={loaded ? "Change job" : "Create job"}
				aside={
					loaded ? (
						<button
							type="button"
							className="btn"
							onClick={() => startOver(current ?? namespace)}
						>
							Cancel change
						</button>
					) : null
				}
			>
				{loaded ? (
					<>
						Changing <span className="mono">{loaded.id}</span>. Keep its name and type;
						the record holds the changed lines.
					</>
				) : (
					<>
						Fill in the input and check the generated files in the editor.{" "}
						{live ? "The last step saves them as a record. " : ""}Nothing is ever
						applied directly.{live ? null : ` ${DISABLED_MESSAGE}`}
					</>
				)}
			</PageHead>
			<div ref={bar} className="steps">
				{["Type & namespace", "Input", "Editor & checks", live ? "Record" : "Send MR"].map(
					(name, index) => (
						<button
							key={name}
							type="button"
							aria-current={step === index + 1 ? "step" : undefined}
							className={step > index + 1 ? "done" : ""}
							disabled={
								index + 1 > step ? !reachable[index] : Boolean(loaded) && index < 2
							}
							onClick={() => open(index + 1)}
						>
							<i>{step > index + 1 ? "✓" : index + 1}</i>
							<span>{name}</span>
						</button>
					),
				)}
			</div>
			{current && current !== namespace && !follows ? (
				<p className="note">
					This draft stays in the namespace {namespace}, although the menu now shows{" "}
					{current}.{" "}
					<button type="button" className="link" onClick={() => startOver(current)}>
						Start again in {current}
					</button>
				</p>
			) : null}
			{step === 1 ? (
				<section className="panel">
					{live && schemas.isError ? (
						<p role="alert" className="pb">
							Morax job schemas unavailable or unauthorized.
						</p>
					) : live && !schemas.data ? (
						<LoadingSkeleton label="Loading the task types…" className="p-4" />
					) : (
						<TypeCards
							types={types}
							value={typeName}
							fromSchemas={live}
							onChange={(name) => {
								if (name === typeName) return;
								setTypeName(name);
								show(null);
								if (record.dirty || record.saved) record.edited();
							}}
						/>
					)}
					<div className="pb pt-3.5!">
						<div className="flex flex-wrap items-center gap-2.5">
							<span className="muted">
								Namespace: <b className="text-ink">{namespace || "none"}</b>
							</span>
							<button
								type="button"
								className="btn pri"
								disabled={!type}
								onClick={() => open(2)}
							>
								Next
							</button>
							{blocked && !schemas.isError ? (
								<span className="text-warn">{blocked}</span>
							) : null}
						</div>
						{live ? (
							<div className="mt-4 flex flex-wrap items-end gap-2.5 border-line border-t pt-4">
								<div className="field w-80 max-w-full">
									<label htmlFor="existing-job">
										Existing job ID (for modification)
									</label>
									<input
										id="existing-job"
										value={jobId}
										placeholder="database.table"
										onChange={(e) => setJobId(e.target.value)}
									/>
								</div>
								<button
									type="button"
									className="btn"
									disabled={!jobId.trim() || record.busy}
									onClick={load}
								>
									Load authorized Morax job
								</button>
								{record.message ? (
									<p role="alert" className="basis-full text-bad">
										{record.message}
									</p>
								) : null}
							</div>
						) : wantedJob ? (
							<p className="note mt-3.5">
								The spec of {wantedJob} can be loaded here only while workflow
								records are on. Until then, change it with a merge request in Morax.
							</p>
						) : null}
					</div>
				</section>
			) : null}
			{step === 2 && type ? (
				<section className="panel">
					<header>
						<h3 aria-level={2}>Fill in the input for {type.name}</h3>
						<Tag tone="acc">{KIND_LABEL[type.kind]}</Tag>
						{live ? null : (
							<SampleTag what="The filled-in values are examples. They are not the settings of a real job." />
						)}
					</header>
					<div className="pb">
						<InputFields
							form={form}
							tables={tables}
							catalogFailed={inventory.isError}
							schemas={schemas.data}
							folder={folder}
							onChange={change}
						/>
						<div className="mt-3.5 flex gap-2.5">
							<button type="button" className="btn" onClick={() => setStep(1)}>
								Back
							</button>
							<button
								type="button"
								className="btn pri"
								disabled={!files && loading}
								onClick={() => open(3)}
							>
								{files
									? "Go to the editor"
									: loading
										? "Reading the source…"
										: "Generate spec"}
							</button>
						</div>
						{files ? (
							<p className="muted mt-2">
								Changing the input here rebuilds the spec. Edits in the editor will
								be lost.
							</p>
						) : null}
					</div>
				</section>
			) : null}
			{step === 3 && files ? (
				<FileEditor
					files={files}
					file={file}
					checks={checks}
					tag={
						loaded ? "loaded from Morax, you can edit it" : "generated, you can edit it"
					}
					canAddFiles={live}
					next={
						<button
							type="button"
							className="btn pri"
							disabled={!passed}
							onClick={() => setStep(4)}
						>
							{live ? "Go to the record" : "Go to the MR"}
						</button>
					}
					onFile={setFile}
					onFiles={(next, name) => {
						setFiles(next);
						setFile(name);
						setChecks(null);
						record.edited();
					}}
					onVerify={verify}
					onReset={() => {
						show(loaded ? loaded.files : jobFiles(form, source));
						record.edited();
					}}
					onBack={loaded ? undefined : () => setStep(2)}
				/>
			) : null}
			{step === 4 && files ? (
				<SubmitStep
					live={live}
					record={record}
					title={shownTitle}
					justification={shownText}
					unchanged={
						loaded !== null && JSON.stringify(loaded.files) === JSON.stringify(files)
					}
					blocked={blocked}
					onTitle={(value) => {
						setTitle(value);
						record.edited();
					}}
					onJustification={(value) => {
						setJustification(value);
						record.edited();
					}}
					onBack={() => setStep(3)}
				/>
			) : null}
		</>
	);
}

/** Create or change a job. `?job=<id>` names a job to change, `?source=<table>` a source table. */
export function JobRequestPage() {
	const session = useSessionQuery();
	if (session.data) return <JobWizard session={session.data} />;
	return (
		<>
			<PageHead title="Create job" />
			{session.isError ? (
				<p role="alert" className="note">
					Session unavailable. Sign in again.
				</p>
			) : (
				<LoadingSkeleton label="Loading…" />
			)}
		</>
	);
}
