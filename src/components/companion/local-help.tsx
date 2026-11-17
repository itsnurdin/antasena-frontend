"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useId, useRef, useState } from "react";
import { type PetMood, PetSprite } from "./pet-sprite";

const TOPICS = [
	[
		"Explain catalog fields",
		"Columns describe the declared schema. Live types and row estimates appear when ClickHouse is reachable. Drift compares declared and observed columns; missing live evidence does not mean the schema matches.",
	],
	[
		"Understand job states",
		"Queued means a run is waiting; running means work has started; success means Airflow reported completion; failed means a run needs investigation. A successful run can produce zero rows. Inspect the job history and source definitions before drawing conclusions about the data.",
	],
	[
		"Bronze, Silver and Gold",
		"Bronze typically holds landing data, Silver holds cleaned or conformed data, and Gold serves consumers. Read the dataset's actual description and lineage: the tier label alone does not establish its quality or approval.",
	],
	[
		"Why is a feature unavailable?",
		"Local preview supports browsing without Google sign-in. Workflow saving needs configured identity and permissions; AI chat also needs a configured provider. Ontology and glossary pages need source declarations. Missing quality or usage results mean evidence is unavailable.",
	],
] as const;

function safeId(raw: string | null) {
	return raw && /^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,255}$/.test(raw) ? raw : null;
}

/** Route context stays in this component; it is never sent to the assistant or persisted. */
function PageHelp() {
	const path = usePathname();
	const params = useSearchParams();
	const table = path === "/catalog" ? safeId(params.get("table")) : null;
	let job: string | null = null;
	if (path.startsWith("/jobs/") && path !== "/jobs/new") {
		try {
			job = safeId(decodeURIComponent(path.slice(6)));
		} catch {
			/* Invalid URLs get general help. */
		}
	}
	const context =
		path === "/catalog"
			? "Catalog: browse definitions, columns and lineage. Live observations appear when their source is available."
			: path.startsWith("/jobs")
				? "Jobs: inspect Morax definitions and available execution history. A saved request never deploys a job."
				: path === "/runs"
					? "Runs: browse execution history for jobs you can read. Some history windows can be empty after permission filtering; Next can still lead to older runs."
					: ["/ontology", "/glossary", "/products"].includes(path)
						? "Semantic metadata: explore declared concepts, terms and products. An empty or unconfigured view means source declarations or evidence are missing."
						: "Explore the catalog for datasets, Jobs for definitions, and Runs for execution history. Guidelines explain local preview and request boundaries.";
	return (
		<section aria-label="Help for this page" className="space-y-3">
			<h3 className="font-semibold">On this page</h3>
			<p>{context}</p>
			{table && (
				<div className="space-y-2 rounded border border-line p-3">
					<p className="break-all">Selected dataset: {table}</p>
					<Link
						className="block text-accent underline"
						href={`/catalog?table=${encodeURIComponent(table)}&tab=columns`}
					>
						Inspect these columns
					</Link>
					<Link
						className="block text-accent underline"
						href={`/catalog?table=${encodeURIComponent(table)}&tab=lineage`}
					>
						Explore this lineage
					</Link>
				</div>
			)}
			{job && (
				<Link
					className="block break-all text-accent underline"
					href={`/jobs/${encodeURIComponent(job)}#execution-history`}
				>
					Execution history for {job}
				</Link>
			)}
		</section>
	);
}

export function LocalHelpPanel({
	close,
	openAi,
	paused,
	togglePause,
}: {
	close: () => void;
	openAi: () => void;
	paused: boolean;
	togglePause: () => void;
}) {
	const heading = useId();
	const [mood, setMood] = useState<PetMood>("wave");
	useEffect(() => {
		if (mood === "idle") return;
		const timer = window.setTimeout(() => setMood("idle"), mood === "wave" ? 720 : 1400);
		return () => window.clearTimeout(timer);
	}, [mood]);
	const panel = useRef<HTMLElement>(null);
	useEffect(() => {
		panel.current?.focus();
	}, []);
	return (
		<section
			ref={panel}
			tabIndex={-1}
			role="dialog"
			aria-modal="false"
			aria-labelledby={heading}
			onKeyDown={(event) => {
				if (event.key === "Escape") {
					event.stopPropagation();
					close();
				}
			}}
			className="fixed bottom-4 right-4 z-50 flex max-h-[min(640px,calc(100dvh-2rem))] w-[min(380px,calc(100vw-2rem))] flex-col overflow-hidden rounded-xl border border-line bg-bg text-left text-ink shadow-2xl"
		>
			<header className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-4 py-3">
				<span className="relative h-[52px] w-[48px] shrink-0" aria-hidden="true">
					<span className="absolute origin-top-left scale-[0.4]">
						<PetSprite mood={mood} paused={paused} />
					</span>
				</span>
				<div className="mr-auto">
					<h2 id={heading} className="font-semibold">
						Lil Durin
					</h2>
					<p className="text-xs text-muted">Built-in local help</p>
				</div>
				<button
					type="button"
					onClick={togglePause}
					aria-label={
						paused
							? "Resume all Lil Durin animations"
							: "Pause all Lil Durin animations"
					}
					className="rounded border border-line px-2 py-1 text-xs"
				>
					{paused ? "Play" : "Pause"}
				</button>
				<button
					type="button"
					onClick={close}
					aria-label="Close Lil Durin chat"
					className="rounded border border-line px-2 py-1 text-xs"
				>
					Close
				</button>
			</header>
			<div className="min-h-0 space-y-4 overflow-y-auto p-4 text-sm">
				<p>
					Hi! I can help you find your way around Antasena. This is built-in guidance,
					available without sign-in or an AI provider.
				</p>
				<Suspense fallback={<p>Loading page guidance…</p>}>
					<PageHelp />
				</Suspense>
				<section aria-label="Local help topics" className="space-y-2">
					<h3 className="font-semibold">What would you like to understand?</h3>
					{TOPICS.map(([title, answer]) => (
						<details
							key={title}
							className="rounded border border-line p-3"
							onToggle={(event) => {
								if (event.currentTarget.open) setMood("curious");
							}}
						>
							<summary className="cursor-pointer font-medium">{title}</summary>
							<p className="mt-2">{answer}</p>
						</details>
					))}
				</section>
				<nav
					aria-label="Lil Durin shortcuts"
					className="flex flex-wrap gap-3"
					onClick={() => setMood("happy")}
					onKeyDown={(event) => {
						if (event.key === "Enter") setMood("happy");
					}}
				>
					<Link href="/catalog" className="text-accent underline">
						Data catalog
					</Link>
					<Link href="/jobs" className="text-accent underline">
						Jobs
					</Link>
					<Link href="/runs" className="text-accent underline">
						Runs
					</Link>
					<Link href="/guidelines" className="text-accent underline">
						Guidelines
					</Link>
				</nav>
			</div>
			<footer className="space-y-2 border-t border-line p-4 text-xs">
				<p>
					AI chat is separate. Opening it does not share this page or the selected
					dataset. Dataset sharing requires your explicit selection in AI chat.
				</p>
				<button
					type="button"
					onClick={openAi}
					className="rounded border border-line px-3 py-2"
				>
					AI chat
				</button>
			</footer>
		</section>
	);
}
