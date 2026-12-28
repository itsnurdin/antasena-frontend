"use client";

import { useMemo } from "react";
import { useDismiss } from "@/components/home/use-dismiss";
import { Ico, type IconName } from "@/components/portal/ico";
import { PageHead } from "@/components/portal/page-head";
import { useNamespace } from "@/lib/namespace";
import { showsExamples } from "@/lib/sample/home";
import { useShowExamples } from "@/lib/show-examples";
import { storedValue } from "@/lib/stored-value";
import { type CardContent, Empty, OverviewCard } from "./overview-card";
import { useActivityCard, useEstateCard, useHealthCard, useJobHealth } from "./overview-live";
import { QUICK_CARD, qualityCard, streamCard, tasksCard } from "./overview-samples";

const CARDS = {
	health: ["pulse", "Job health"],
	estate: ["catalog", "Data assets"],
	tasks: ["reviews", "My tasks"],
	quality: ["coverage", "Data quality"],
	stream: ["streams", "Stream"],
	activity: ["audit", "Recent activity"],
	quick: ["build", "Quick start"],
} as const satisfies Record<string, [IconName, string]>;
type CardId = keyof typeof CARDS;
const IDS = Object.keys(CARDS) as CardId[];

/** How the reader arranged the cards. */
interface Arrangement {
	cols: 1 | 2;
	shut: CardId[];
	hide: CardId[];
}
const stored = storedValue("antasena:overview");

export function readArrangement(text: string | null): Arrangement {
	let saved: Partial<Record<keyof Arrangement, unknown>> = {};
	try {
		saved = JSON.parse(text ?? "{}") ?? {};
	} catch {
		/* Not ours: start from the default. */
	}
	const ids = (value: unknown) => IDS.filter((id) => Array.isArray(value) && value.includes(id));
	return { cols: saved.cols === 1 ? 1 : 2, shut: ids(saved.shut), hide: ids(saved.hide) };
}

const flip = (list: CardId[], id: CardId) =>
	list.includes(id) ? list.filter((item) => item !== id) : [...list, id];

function Customise({ hidden, onFlip }: { hidden: CardId[]; onFlip: (id: CardId) => void }) {
	const box = useDismiss();
	const [examples, setExamples] = useShowExamples();
	return (
		<details className="cz" ref={box}>
			<summary className="btn">
				<Ico name="settings" />
				Customise
			</summary>
			{/* biome-ignore lint/a11y/useSemanticElements: a pop-out list of toggles. */}
			<div role="group" aria-label="Cards shown">
				{IDS.map((id) => (
					<button
						key={id}
						type="button"
						className="ni"
						aria-pressed={!hidden.includes(id)}
						onClick={() => onFlip(id)}
					>
						<Ico name={CARDS[id][0]} />
						<span className="t">{CARDS[id][1]}</span>
						<Ico name="tick" />
					</button>
				))}
				<button
					type="button"
					className="ni"
					aria-pressed={examples}
					title="Example jobs and tables that come with Morax"
					onClick={() => setExamples(!examples)}
				>
					<Ico name="info" />
					<span className="t">Example definitions</span>
					<Ico name="tick" />
				</button>
			</div>
		</details>
	);
}

export function WorkspaceOverview() {
	const saved = stored.use();
	const { cols, shut, hide } = useMemo(() => readArrangement(saved), [saved]);
	const arrange = (change: Partial<Arrangement>) =>
		stored.set(JSON.stringify({ cols, shut, hide, ...change }));
	const { current, all } = useNamespace();
	const examples = showsExamples(current, all);
	const health = useJobHealth();
	const content: Record<CardId, CardContent> = {
		health: useHealthCard(health),
		estate: useEstateCard(),
		tasks: tasksCard(examples),
		quality: qualityCard(examples),
		stream: streamCard(examples),
		activity: useActivityCard(examples),
		quick: QUICK_CARD,
	};
	const shown = IDS.filter((id) => !hide.includes(id));
	const allShut = shown.length > 0 && shown.every((id) => shut.includes(id));
	const { jobs, succeeded } = health;
	return (
		<>
			<PageHead
				title="Overview"
				strip={[
					{ n: jobs?.length ?? "–", label: jobs?.length === 1 ? "job" : "jobs" },
					{ n: succeeded === null ? "–" : `${succeeded}%`, label: "last runs succeeded" },
					{ n: "–", label: "waiting for approval, not connected" },
					{ n: "–", label: "stale tables, not measured" },
				]}
			>
				What needs your attention{current ? ` in namespace ${current}` : ""}. To ask or
				create something, start from Home.
			</PageHead>
			<div className="obar">
				<div>
					<h2>Summary by topic</h2>
					<p>Each card sums up one area. Open the card to see the full page.</p>
				</div>
				<div className="r">
					<button
						type="button"
						className="btn"
						disabled={!shown.length}
						onClick={() => arrange({ shut: allShut ? [] : shown })}
					>
						<Ico name="updown" />
						{allShut ? "Open all" : "Collapse all"}
					</button>
					{/* biome-ignore lint/a11y/useSemanticElements: two toggles, not a form part. */}
					<div className="seg" role="group" aria-label="Card layout">
						{(
							[
								[1, "rows", "One column"],
								[2, "colz", "Two columns"],
							] as const
						).map(([value, icon, label]) => (
							<button
								key={value}
								type="button"
								aria-pressed={cols === value}
								aria-label={label}
								title={label}
								onClick={() => arrange({ cols: value })}
							>
								<Ico name={icon} />
							</button>
						))}
					</div>
					<Customise hidden={hide} onFlip={(id) => arrange({ hide: flip(hide, id) })} />
				</div>
			</div>
			{shown.length ? (
				<div className={`ovg c${cols}`}>
					{shown.map((id) => (
						<OverviewCard
							key={id}
							icon={CARDS[id][0]}
							title={CARDS[id][1]}
							open={!shut.includes(id)}
							onToggle={() => arrange({ shut: flip(shut, id) })}
							content={content[id]}
						/>
					))}
				</div>
			) : (
				<section className="panel" aria-label="Cards">
					<Empty
						icon="summary"
						title="All cards are hidden"
						text="Pick cards under Customise."
					/>
				</section>
			)}
		</>
	);
}
