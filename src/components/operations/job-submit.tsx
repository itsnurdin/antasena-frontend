"use client";

import { SampleTag } from "@/components/portal/tag";
import { sampleOnly } from "@/components/portal/toast";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Validation } from "@/lib/operations-api";
import { FormField } from "./record-form";
import {
	DECISION,
	DISABLED_MESSAGE,
	NEXT_STEP,
	RecordResult,
	type useRecordDraft,
} from "./records";

const STAGES = [
	"morax branch created",
	"CI: governance",
	"CI: consistency",
	"CI: validate (verify specs)",
	"CI: plan",
	"CI: path matches namespace",
	"Waiting for approver",
];

/** The answer of the backend to the checked or saved draft. */
function ValidationResult({ result }: { result: Validation }) {
	return (
		<section aria-label="Validation results" className="grid gap-2.5">
			<h3>
				{result.valid
					? "Schema checks passed; execution is not authorized."
					: "Validation failed"}
			</h3>
			{result.errors.length ? (
				<div className="chk">
					{result.errors.map((error) => (
						<div key={error}>
							<span className="dot bad">×</span>
							<span className="min-w-0 break-words">{error}</span>
						</div>
					))}
				</div>
			) : null}
			<ScrollArea as="pre" label="Generated text" className="code max-h-96">
				{result.yaml}
			</ScrollArea>
			{result.diff ? (
				<details>
					<summary>Proposed file changes</summary>
					<ScrollArea as="pre" label="Proposed changes" className="code mt-2 max-h-96">
						{result.diff}
					</ScrollArea>
				</details>
			) : null}
			{result.warnings.map((warning) => (
				<p key={warning} className="muted">
					{warning}
				</p>
			))}
		</section>
	);
}

/** Step 4. With records on it saves one; no merge request is opened either way. */
export function SubmitStep({
	live,
	record,
	title,
	justification,
	unchanged,
	blocked,
	onTitle,
	onJustification,
	onBack,
}: {
	live: boolean;
	record: ReturnType<typeof useRecordDraft>;
	title: string;
	justification: string;
	/** A change request whose files equal the loaded job. */
	unchanged: boolean;
	/** Why nothing can be sent from this namespace. */
	blocked: string;
	onTitle: (value: string) => void;
	onJustification: (value: string) => void;
	onBack: () => void;
}) {
	return (
		<section className="panel">
			<header>
				<h3 aria-level={2}>Submit the change</h3>
				{live ? null : (
					<SampleTag what="An example of the last step. No merge request is opened." />
				)}
			</header>
			<div className="pb">
				<div className="grid2" style={{ gap: 14 }}>
					<div>
						<p>
							{live ? (
								DECISION.job
							) : (
								<>
									Planned: Antasena opens an MR to{" "}
									<span className="mono">morax-data-live</span> as a bot, with
									your name in the description. Nothing changes in the cluster
									until the MR is merged and the CI deploy runs.
								</>
							)}
						</p>
						<div className="form mt-3">
							<FormField label={live ? "Title" : "MR title"} full>
								{(id) => (
									<input
										id={id}
										value={title}
										maxLength={160}
										onChange={(e) => onTitle(e.target.value)}
									/>
								)}
							</FormField>
							<FormField
								label={live ? "Justification" : "Description"}
								note={live ? "Do not enter credentials or sensitive data." : null}
								full
							>
								{(id) => (
									<textarea
										id={id}
										rows={3}
										placeholder="Why this job is needed"
										value={justification}
										maxLength={4000}
										onChange={(e) => onJustification(e.target.value)}
									/>
								)}
							</FormField>
						</div>
						<div className="mt-3 flex flex-wrap gap-2">
							<button type="button" className="btn" onClick={onBack}>
								Back
							</button>
							{live ? (
								<>
									<button
										type="button"
										className="btn"
										disabled={record.busy || blocked !== ""}
										onClick={() => void record.validate()}
									>
										Validate and preview YAML
									</button>
									<button
										type="button"
										className="btn pri"
										disabled={!record.canSave || unchanged}
										onClick={() => void record.save()}
									>
										Save record
									</button>
								</>
							) : (
								<button
									type="button"
									className="btn pri"
									onClick={() => sampleOnly("Open MR")}
								>
									Open MR
								</button>
							)}
						</div>
						{unchanged ? (
							<p className="note mt-3">
								No changes yet compared with the current spec.
							</p>
						) : null}
						{blocked ? (
							<p role="alert" className="note mt-3">
								{blocked}
							</p>
						) : null}
						{live ? null : (
							<p className="note mt-3">
								{DISABLED_MESSAGE} {NEXT_STEP.job}
							</p>
						)}
						<RecordResult message={record.message} saved={record.saved} />
					</div>
					<div>
						{record.preview ? (
							<ValidationResult result={record.preview} />
						) : (
							<>
								<h3 className="mb-2">Stages</h3>
								<div className="chk">
									{STAGES.map((stage, index) => (
										<div key={stage}>
											<span className="dot idle">{index + 1}</span>
											<span>{stage}</span>
										</div>
									))}
								</div>
								{live ? (
									<p className="muted mt-2.5">
										These start with a merge request in Morax. This page does
										not open one.
									</p>
								) : null}
							</>
						)}
					</div>
				</div>
			</div>
		</section>
	);
}
