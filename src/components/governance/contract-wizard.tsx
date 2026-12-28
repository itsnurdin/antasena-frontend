"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import { PageHead, PageMeta } from "@/components/portal/page-head";
import { Tag } from "@/components/portal/tag";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
	contractChecks,
	type DraftContract,
	type DraftField,
	FIELD_TYPES,
	NEW_CONTRACT,
	newVersion,
	protoPath,
	protoText,
	releaseStages,
	repoChanges,
	STEPS,
	schemaOf,
	snake,
} from "@/lib/sample/governance-contract";
import { useStepFocus } from "@/lib/step-focus";
import { CheckLines, Dot } from "./check-list";

/** The stage where the simulated release waits for a person. */
const WAITS_AT = 4;
const TICK_MS = 700;

export function WizardHeader({ version = false }: { version?: boolean }) {
	return (
		<PageMeta value={{ icon: "contracts" }}>
			<PageHead
				title={version ? "New contract version" : "New data contract"}
				aside={<Tag tone="info">simulation, sample data</Tag>}
			>
				A stream needs its data contract registered in euis first. This simulation follows
				the euis repo: the Protobuf source lives in git, buf checks it, a tag per domain
				locks it, then it is published to the registry.
			</PageHead>
		</PageMeta>
	);
}

/** Starts again when the address asks for a version of another domain. */
export function ContractWizard() {
	const domain = useSearchParams().get("version");
	return <Wizard key={domain} start={newVersion(domain) ?? NEW_CONTRACT} />;
}

/** Five steps to a stream contract. All of it stays in this page: nothing is stored or sent. */
function Wizard({ start }: { start: DraftContract }) {
	const [draft, setDraft] = useState(start);
	const [step, setStep] = useState(1);
	const bar = useStepFocus<HTMLElement>(step);
	/** The release stage that runs, or null before the merge request is "opened". */
	const [stage, setStage] = useState<number | null>(null);
	const change = (part: Partial<DraftContract>) => setDraft((old) => ({ ...old, ...part }));
	const valid = contractChecks(draft).every(([state]) => state !== "bad");
	const reachable = (target: number) => target <= Math.max(3, step) || stage !== null || valid;

	useEffect(() => {
		if (stage === null || stage >= WAITS_AT) return;
		const timer = setTimeout(() => setStage(stage + 1), TICK_MS);
		return () => clearTimeout(timer);
	}, [stage]);

	const next = (to: number, disabled = false) => (
		<button type="button" className="btn pri" disabled={disabled} onClick={() => setStep(to)}>
			Next
		</button>
	);
	const back = (to: number) => (
		<button type="button" className="btn" onClick={() => setStep(to)}>
			Back
		</button>
	);

	return (
		<>
			<WizardHeader version={draft.mode === "version"} />
			<nav ref={bar} className="steps" aria-label="Steps">
				{STEPS.map((name, index) => {
					const at = index + 1;
					return (
						<button
							key={name}
							type="button"
							aria-current={at === step ? "step" : undefined}
							className={at < step ? "done" : ""}
							disabled={!reachable(at)}
							onClick={() => setStep(at)}
						>
							<i>{at < step ? "✓" : at}</i>
							<span>{name}</span>
						</button>
					);
				})}
			</nav>
			{step === 1 ? (
				<DomainStep
					draft={draft}
					change={change}
					propose={(version) => setDraft(version)}
					next={next(2)}
				/>
			) : step === 2 ? (
				<FieldsStep draft={draft} change={change} back={back(1)} next={next(3)} />
			) : step === 3 ? (
				<PreviewStep draft={draft} back={back(2)} next={next(4, !valid)} />
			) : step === 4 ? (
				<ChangesStep draft={draft} back={back(3)} next={next(5)} />
			) : (
				<ReleaseStep draft={draft} stage={stage} back={back(4)} open={() => setStage(0)} />
			)}
		</>
	);
}

interface StepProps {
	draft: DraftContract;
	back?: ReactNode;
	next?: ReactNode;
}
type Change = (part: Partial<DraftContract>) => void;

function DomainStep({
	draft,
	change,
	propose,
	next,
}: StepProps & { change: Change; propose: (version: DraftContract) => void }) {
	const version = draft.mode === "version";
	const existing = version ? undefined : schemaOf(draft.domain);
	const follow = newVersion(draft.domain);
	const text = (
		key: "domain" | "owner" | "message",
		label: string,
		hint: string,
		className = "field",
	) => (
		<div className={className}>
			<label htmlFor={`contract-${key}`}>{label}</label>
			<input
				id={`contract-${key}`}
				value={draft[key]}
				readOnly={version}
				aria-describedby={hint ? `contract-${key}-hint` : undefined}
				onChange={(event) => change({ [key]: event.target.value })}
			/>
			{hint ? <small id={`contract-${key}-hint`}>{hint}</small> : null}
		</div>
	);
	return (
		<section className="panel">
			<header>
				<h3 aria-level={2}>
					{version ? `New version of ${draft.domain}` : "Domain and owner"}
				</h3>
				{version ? <Tag tone="info">existing contract</Tag> : null}
			</header>
			<div className="pb">
				{existing ? (
					<div className="chk mb-3">
						<div>
							<Dot state="warn" />
							<div>
								<b>The domain "{draft.domain}" already exists</b>
								<div className="muted">
									Tag {existing.tag} · {existing.reg}. Creating it again would
									break the field numbers consumers rely on. Change it with a new
									version, or pick another name.
								</div>
								<div className="mt-2 flex flex-wrap gap-1.5">
									{follow ? (
										<button
											type="button"
											className="btn sm pri"
											onClick={() => propose(follow)}
										>
											Propose a new version
										</button>
									) : null}
									<Link href="/contracts?tab=schemas" className="btn sm">
										Open existing contract
									</Link>
								</div>
							</div>
						</div>
					</div>
				) : null}
				<div className="form">
					{text(
						"domain",
						"Domain",
						version
							? "the domain is fixed for a new version"
							: "a domain is a proto subtree with its own consumers and release tags",
					)}
					{text("owner", "Owner team", "")}
					{text("message", version ? "Message" : "First message name", "PascalCase")}
					<div className="field">
						<label htmlFor="contract-package">Package</label>
						<input
							id="contract-package"
							value={`dci.${snake(draft.domain)}.v1`}
							readOnly
							aria-describedby="contract-package-hint"
						/>
						<small id="contract-package-hint">
							derived from the domain, like dci.mail_alert.v1
						</small>
					</div>
					<div className="field full">
						<label htmlFor="contract-description">Description</label>
						<input
							id="contract-description"
							value={draft.description}
							onChange={(event) => change({ description: event.target.value })}
						/>
					</div>
				</div>
				<div className="mt-3.5 flex gap-2.5">
					<Link href="/contracts" className="btn">
						Cancel
					</Link>
					{next}
				</div>
			</div>
		</section>
	);
}

function FieldsStep({ draft, change, back, next }: StepProps & { change: Change }) {
	const version = draft.mode === "version";
	const edit = (key: number, part: Partial<DraftField>) =>
		change({
			fields: draft.fields.map((item) => (item.key === key ? { ...item, ...part } : item)),
		});
	const add = () =>
		change({
			fields: [
				...draft.fields,
				{
					key: Math.max(0, ...draft.fields.map((item) => item.key)) + 1,
					name: `new_field_${draft.fields.length + 1}`,
					type: "string",
					pii: false,
					locked: false,
				},
			],
		});
	return (
		<section className="panel">
			<header>
				<h3 aria-level={2}>Fields of {draft.message}</h3>
				<button type="button" className="btn sm" onClick={add}>
					+ Field
				</button>
			</header>
			<div className="tw">
				<table aria-label={`Fields of ${draft.message}`}>
					<thead>
						<tr>
							<th scope="col">#</th>
							<th scope="col">Name</th>
							<th scope="col">Type</th>
							<th scope="col">PII</th>
							<th scope="col">
								<span className="vh">Actions</span>
							</th>
						</tr>
					</thead>
					<tbody>
						{draft.fields.map((item, index) => (
							<tr key={item.key}>
								<td className="mono">{index + 1}</td>
								<td>
									<input
										className="mono w-full min-w-[140px] border border-line bg-surface"
										aria-label={`Field ${index + 1} name`}
										value={item.name}
										disabled={item.locked}
										onChange={(event) =>
											edit(item.key, { name: event.target.value })
										}
									/>
								</td>
								<td>
									<select
										className="disabled:opacity-70 border border-line bg-surface"
										aria-label={`Field ${index + 1} type`}
										value={item.type}
										disabled={item.locked}
										onChange={(event) =>
											edit(item.key, { type: event.target.value })
										}
									>
										{FIELD_TYPES.map((type) => (
											<option key={type}>{type}</option>
										))}
									</select>
								</td>
								<td>
									<input
										type="checkbox"
										className="my-[3px] mr-[3px] ml-1"
										aria-label={`Field ${index + 1} is PII`}
										checked={item.pii}
										disabled={item.locked}
										onChange={(event) =>
											edit(item.key, { pii: event.target.checked })
										}
									/>
								</td>
								<td>
									{item.locked ? (
										<Tag tone="info">locked</Tag>
									) : (
										<button
											type="button"
											className="btn sm"
											aria-label={`Remove field ${item.name}`}
											disabled={!version && draft.fields.length < 2}
											onClick={() =>
												change({
													fields: draft.fields.filter(
														(other) => other.key !== item.key,
													),
												})
											}
										>
											Remove
										</button>
									)}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			<div className="pb">
				<p className="muted">
					{version
						? "Existing fields are locked because their numbers are already on the wire. You can only add fields. Removing a field needs a "
						: "Field numbers follow the order and are locked at the first tag. Removing a field later needs a "}
					<span className="mono">reserved</span>
					{version
						? " statement and is not part of this simulation."
						: " statement in the same commit. Fixed order of steps: first the contract, then the stream."}
				</p>
				<div className="mt-3 flex gap-2.5">
					{back}
					{next}
				</div>
			</div>
		</section>
	);
}

function PreviewStep({ draft, back, next }: StepProps) {
	const checks = contractChecks(draft);
	const problems = checks.filter(([state]) => state === "bad").length;
	const version = draft.mode === "version";
	return (
		<div className="split" style={{ gridTemplateColumns: "minmax(0,6fr) minmax(0,6fr)" }}>
			<section className="panel">
				<header>
					<h3 aria-level={2}>{protoPath(draft.domain)}</h3>
					<Tag tone={version ? "info" : "ok"}>{version ? "modified" : "new file"}</Tag>
				</header>
				<div className="pb">
					<ScrollArea as="pre" label="Protobuf file" className="code">
						{protoText(draft)}
					</ScrollArea>
				</div>
			</section>
			<section className="panel">
				<header>
					<h3 aria-level={2}>Checks</h3>
					{problems ? (
						<Tag tone="bad">{problems} problems</Tag>
					) : (
						<Tag tone="ok">Ready for MR</Tag>
					)}
				</header>
				<div className="pb">
					<CheckLines lines={checks} />
					<p className="muted mt-2.5">
						Checks here mirror buf lint and the repo rules. The real result comes from
						CI after the MR.
					</p>
					<div className="mt-3 flex gap-2.5">
						{back}
						{next}
					</div>
				</div>
			</section>
		</div>
	);
}

function ChangesStep({ draft, back, next }: StepProps) {
	return (
		<section className="panel">
			<header>
				<h3 aria-level={2}>What the MR changes in the euis repo</h3>
			</header>
			<div className="pb grid gap-3">
				<div className="list rounded-[3px] border border-line">
					{repoChanges(draft).map(([kind, path, text]) => (
						<div key={path}>
							<Tag tone={kind === "new" ? "ok" : "info"}>{kind}</Tag>
							<div className="grow">
								<div className="mono">{path}</div>
								<div className="muted">{text}</div>
							</div>
						</div>
					))}
				</div>
				<p className="muted">
					The proto repo is owned by the platform team, so the owner of euis reviews the
					MR. Antasena only opens it. Which repo receives stream and schema MRs is still
					an open decision (Q7).
					{draft.mode === "version"
						? " An intentional breaking change is not a new version of the same package. How euis handles that (for example a v2 package directory) is not verified."
						: ""}
				</p>
				<div className="flex gap-2.5">
					{back}
					{next}
				</div>
			</div>
		</section>
	);
}

function ReleaseStep({
	draft,
	stage,
	back,
	open,
}: StepProps & { stage: number | null; open: () => void }) {
	const version = draft.mode === "version";
	return (
		<section className="panel">
			<header>
				<h3 aria-level={2}>Release path</h3>
				{stage === null ? null : <Tag tone="ok">MR opened (simulated)</Tag>}
			</header>
			<div className="pb">
				<div className="grid2 gap-3.5">
					<div>
						<p>
							In the planned flow, opening the MR is the only step Antasena performs.
							CI and review follow automatically. Tagging and publishing to the
							registry are operator steps and are not done by Antasena.
						</p>
						<div className="mt-3 flex gap-2">
							{back}
							<button
								type="button"
								className="btn pri"
								disabled={stage !== null}
								onClick={open}
							>
								{stage === null ? "Open MR" : "MR opened (simulated)"}
							</button>
						</div>
						{stage !== null && stage >= WAITS_AT ? (
							<>
								<p className="mt-3">
									<Tag tone="warn">Waiting for operator tag and publish</Tag>
								</p>
								<p className="muted mt-1.5">
									{version
										? "The current version stays in use until the new tag is published."
										: "The contract would be listed as pending. Create stream cannot select it until it is registered."}{" "}
									This was a simulation: no merge request was opened.
								</p>
								<div className="mt-2">
									<Link href="/contracts" className="btn sm">
										Back to Data contracts
									</Link>
								</div>
							</>
						) : null}
					</div>
					<div>
						<h3 className="mb-2">Stages</h3>
						<div className="chk" aria-live="polite">
							{releaseStages(draft).map((item, index) => {
								const state =
									stage === null || index > stage || item.operator
										? "idle"
										: index < stage
											? "ok"
											: "run";
								return (
									<div key={item.label}>
										<Dot state={state}>
											{state === "idle" ? index + 1 : undefined}
										</Dot>
										<span>
											{item.label}
											{item.operator ? (
												<>
													{" "}
													<Tag tone="warn">operator</Tag>
												</>
											) : null}
										</span>
									</div>
								);
							})}
						</div>
					</div>
				</div>
			</div>
		</section>
	);
}
