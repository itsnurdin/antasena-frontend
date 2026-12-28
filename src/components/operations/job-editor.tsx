"use client";

import { type KeyboardEvent, type ReactNode, useId, useState } from "react";
import { SampleTag, Tag } from "@/components/portal/tag";
import { toast } from "@/components/portal/toast";
import type { Check } from "./job-checks";
import { ASSET_DIR } from "./job-draft";

const MARK = { ok: "✓", warn: "!", bad: "×" };
/** The names the backend accepts for an asset. */
const ASSET_NAME = /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,100}$/;

function CheckList({ checks }: { checks: Check[] }) {
	const bad = checks.filter((check) => check.state === "bad").length;
	return (
		<>
			<div className="mb-2.5">
				{bad ? (
					<Tag tone="bad">{bad} to fix first</Tag>
				) : (
					<Tag tone="ok">Passed first checks</Tag>
				)}
			</div>
			<p className="muted mb-2.5">
				This is a preview in the browser. What decides is validate-job in the backend, then
				morax CI.
			</p>
			<div className="chk">
				{checks.map((check) => (
					<div key={check.name + check.detail}>
						<span className={`dot ${check.state}`}>{MARK[check.state]}</span>
						<div className="min-w-0">
							<b>{check.name}</b>
							<div className="muted break-words">{check.detail}</div>
						</div>
					</div>
				))}
			</div>
		</>
	);
}

/** Step 3: the generated files, and what the browser can check about them. */
export function FileEditor({
	files,
	file,
	checks,
	tag,
	canAddFiles,
	next,
	onFile,
	onFiles,
	onVerify,
	onReset,
	onBack,
}: {
	files: Record<string, string>;
	file: string;
	checks: Check[] | null;
	tag: string;
	canAddFiles: boolean;
	/** The button to the last step. */
	next: ReactNode;
	onFile: (name: string) => void;
	onFiles: (files: Record<string, string>, file: string) => void;
	onVerify: () => void;
	onReset: () => void;
	/** Missing for a loaded job: its spec is not made from the form. */
	onBack?: () => void;
}) {
	const id = useId();
	const [added, setAdded] = useState("");
	const names = Object.keys(files);
	const move = (event: KeyboardEvent<HTMLDivElement>) => {
		const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
		if (!step) return;
		event.preventDefault();
		const at = (names.indexOf(file) + step + names.length) % names.length;
		onFile(names[at]);
		event.currentTarget.querySelectorAll<HTMLElement>("[role=tab]")[at]?.focus();
	};
	const add = () => {
		const name = ASSET_DIR + added.trim();
		if (!ASSET_NAME.test(added.trim()))
			return toast("Use a plain file name, such as query.sql");
		if (name in files) return toast(`${added.trim()} is already there`);
		onFiles({ ...files, [name]: "" }, name);
		setAdded("");
	};
	return (
		<div className="split" style={{ gridTemplateColumns: "minmax(0,7fr) minmax(0,5fr)" }}>
			<section className="panel">
				<header>
					<h3 aria-level={2}>Editor</h3>
					<span className="muted">
						<Tag tone="info">{tag}</Tag>
						{/* Files can be added where records are on. Elsewhere this is a preview. */}
						{canAddFiles ? null : (
							<>
								{" "}
								<SampleTag what="Made from example values. Nothing is saved." />
							</>
						)}
					</span>
				</header>
				<div className="tabs" role="tablist" aria-label="Files of the job" onKeyDown={move}>
					{names.map((name) => (
						<button
							key={name}
							type="button"
							role="tab"
							aria-selected={name === file}
							aria-controls={id}
							tabIndex={name === file ? 0 : -1}
							className="mono"
							onClick={() => onFile(name)}
						>
							{name}
						</button>
					))}
				</div>
				<div className="pb" role="tabpanel" id={id}>
					<textarea
						key={file}
						className="code"
						spellCheck={false}
						aria-label={`Editor file ${file}`}
						value={files[file]}
						onChange={(e) => onFiles({ ...files, [file]: e.target.value }, file)}
					/>
					<div className="mt-2.5 flex flex-wrap items-center gap-2">
						<button type="button" className="btn pri" onClick={onVerify}>
							Verify
						</button>
						<button type="button" className="btn" onClick={onReset}>
							{onBack ? "Reset to generated" : "Reset to the loaded job"}
						</button>
						{canAddFiles ? (
							<>
								<input
									className="control ml-auto w-40"
									aria-label="Name of a new asset file"
									placeholder="new file name"
									value={added}
									onChange={(e) => setAdded(e.target.value)}
								/>
								<button
									type="button"
									className="btn"
									disabled={!added.trim()}
									onClick={add}
								>
									Add file
								</button>
								{file.startsWith(ASSET_DIR) ? (
									<button
										type="button"
										className="btn"
										onClick={() => {
											const { [file]: _removed, ...rest } = files;
											onFiles(rest, Object.keys(rest)[0]);
										}}
									>
										Remove this file
									</button>
								) : null}
							</>
						) : null}
					</div>
				</div>
			</section>
			<section className="panel">
				<header>
					<h3 aria-level={2}>Verification results</h3>
				</header>
				<div className="pb">
					{checks ? (
						<CheckList checks={checks} />
					) : (
						<p className="muted">
							Not verified yet. This is a first check in the browser of schema,
							naming, schedule, LOAD_METHOD and PII.
						</p>
					)}
					<div className="mt-3 flex gap-2">
						{onBack ? (
							<button type="button" className="btn" onClick={onBack}>
								Back
							</button>
						) : null}
						{next}
					</div>
				</div>
			</section>
		</div>
	);
}
