"use client";

import { Tag } from "@/components/portal/tag";
import { lookupLabel, providerDestination } from "@/lib/assistant-api";
import type { Assistant } from "./use-assistant";
import { useDismiss } from "./use-dismiss";

/** Six earlier messages of at most 3,000 characters, and a question of at most 4,000. */
const LIMIT = 6 * 3000 + 4000;

const LOOKUPS = [
	"search_catalog",
	"describe_table",
	"search_jobs",
	"recent_runs",
	"search_glossary",
	"search_help",
];

/** How full the next question is, and what goes along with it. */
export function ContextWindow({
	assistant,
	characters,
	masked,
	lookUp,
}: {
	assistant: Assistant;
	characters: number;
	masked: number;
	lookUp: boolean;
}) {
	const box = useDismiss();
	const used = Math.min(100, (100 * characters) / LIMIT);
	const { capabilities } = assistant;
	const sent = [
		`Your question and the last 6 messages of this conversation${
			capabilities ? `, to ${providerDestination(capabilities.provider)}` : ""
		}`,
		`Email addresses and keys that are recognised are masked first: ${masked} in this conversation`,
		"Metadata of a table only if you attach it, never its rows",
	];
	return (
		<details className="cx" ref={box}>
			<summary className="cbt">
				<i className="ring" style={{ "--v": `${used}%` } as React.CSSProperties} />
				{Math.round(used)}% used
			</summary>
			{/* biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form. */}
			<div
				className="pvw"
				role="group"
				aria-label="What is sent"
				// biome-ignore lint/a11y/noNoninteractiveTabindex: in a low window it is scrolled with the arrow keys.
				tabIndex={0}
			>
				<div>
					<h3 aria-level={2}>Context window</h3>
					{characters.toLocaleString("en-US")} of {LIMIT.toLocaleString("en-US")}{" "}
					characters
				</div>
				<div>
					<h3 aria-level={2}>Sent to the model</h3>
					<div className="chk">
						{sent.map((text) => (
							<div key={text}>
								<span className="dot ok" aria-hidden="true">
									✓
								</span>
								<span>{text}</span>
							</div>
						))}
					</div>
				</div>
				<div>
					<h3 aria-level={2}>Look-ups it may use</h3>
					{capabilities?.lookup ? (
						<div className="chips">
							{LOOKUPS.map((tool) => (
								<span key={tool} title={lookupLabel(tool)}>
									<Tag tone={lookUp ? "acc" : ""}>{tool}</Tag>
								</span>
							))}
						</div>
					) : null}
					<div className="muted" style={{ marginTop: 6 }}>
						{!capabilities?.lookup
							? "None: look-ups are not switched on for this server. "
							: lookUp
								? "Allowed in this conversation. "
								: "Off until you allow them for this conversation. "}
						It only reads and answers. Without the assistant, the Create job form still
						works.
					</div>
				</div>
			</div>
		</details>
	);
}
