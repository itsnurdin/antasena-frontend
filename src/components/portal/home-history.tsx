"use client";

import { Fragment, useState } from "react";
import { useAssistant } from "@/components/home/use-assistant";
import { isBusy, openConversation, useHomeChat } from "@/lib/home-chat";
import { useNamespace } from "@/lib/namespace";
import { SAMPLE_CONVERSATIONS, showsExamples } from "@/lib/sample/home";
import { Ico, type IconName } from "./ico";
import { SampleTag } from "./tag";

interface Entry {
	id: string;
	title: string;
	icon: IconName;
	group: string;
	/** Everything the search looks at. */
	text: string;
	busy?: boolean;
	example?: boolean;
}

/** The conversations of this visit, then the examples of the design. */
export function HomeHistory() {
	const { conversations, current } = useHomeChat();
	const { current: namespace, all } = useNamespace();
	const assistant = useAssistant();
	const [search, setSearch] = useState("");
	const entries: Entry[] = [
		...conversations.map((item) => ({
			id: item.id,
			title: item.title,
			icon: "home" as const,
			group: "This visit",
			text: item.turns
				.map((turn) => `${turn.question} ${turn.reply?.answer ?? ""}`)
				.join(" "),
			busy: isBusy(item),
		})),
		...(showsExamples(namespace, all)
			? SAMPLE_CONVERSATIONS.map((item) => ({
					id: item.id,
					title: item.title,
					icon: item.icon,
					group: item.when,
					text: `${item.question} ${item.answer}`,
					example: true,
				}))
			: []),
	];
	const words = search.trim().toLowerCase();
	const found = entries.filter(({ title, text }) =>
		`${title} ${text}`.toLowerCase().includes(words),
	);
	return (
		<>
			<div className="l2b">
				<button
					type="button"
					className="ni newc"
					onClick={() => {
						openConversation(null);
						document.querySelector<HTMLElement>(".cb textarea")?.focus();
					}}
				>
					<Ico name="build" />
					<span className="t">New conversation</span>
				</button>
				{entries.length ? (
					<div className="hq">
						<Ico name="find" />
						<input
							id="hq"
							value={search}
							placeholder="Search conversations"
							aria-label="Search conversations"
							onChange={(event) => setSearch(event.target.value)}
						/>
					</div>
				) : (
					<div className="lbl">No conversations here yet</div>
				)}
				{found.map((entry, index) => (
					<Fragment key={entry.id}>
						{entry.group === found[index - 1]?.group ? null : (
							<div className="lbl [&_.tag]:leading-3.5">
								{entry.group} {entry.example ? <SampleTag /> : null}
							</div>
						)}
						<button
							type="button"
							className="ni"
							aria-current={entry.id === current || undefined}
							onClick={() => openConversation(entry.id)}
						>
							<Ico name={entry.icon} />
							<span className="t">{entry.title}</span>
							{entry.busy ? (
								<i className="wt" role="img" aria-label="Answering" />
							) : null}
						</button>
					</Fragment>
				))}
				{entries.length && !found.length ? <div className="lbl">No matches</div> : null}
			</div>
			<div className="hs" title={assistant.reason ?? undefined}>
				<i
					style={assistant.state === "ready" ? undefined : { background: "var(--muted)" }}
				/>
				{assistant.label}
			</div>
		</>
	);
}
