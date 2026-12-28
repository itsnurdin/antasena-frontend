"use client";

import { useQuery } from "@tanstack/react-query";
import {
	ArrowUp,
	BookOpen,
	CirclePlay,
	Database,
	KeyRound,
	Search,
	ShieldCheck,
} from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { requestAsk } from "@/components/companion/ask-request";
import { GENERAL_STARTERS } from "@/components/companion/starter-questions";
import { operationsApi } from "@/lib/operations-api";
import { inventoryQuery } from "@/lib/queries";
import { useShowExamples } from "@/lib/show-examples";
import { useFailedJobs } from "./recent-runs";

const STARTER_ICONS = [BookOpen, ShieldCheck, KeyRound, Database];
const PILL =
	"glass inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-1.5 text-left hover:border-accent hover:text-accent";

/** Home starts with a question. Finding data and checking jobs are one click away beside it. */
export function HomeView() {
	const [text, setText] = useState("");
	const [unavailable, setUnavailable] = useState(false);
	const box = useRef<HTMLTextAreaElement>(null);
	const { data: session } = useQuery({
		queryKey: ["session"],
		queryFn: operationsApi.session,
		enabled: false,
	});
	const [examples] = useShowExamples();
	const catalog = useQuery(inventoryQuery({ includeExample: examples }));
	const failed = useFailedJobs();
	const signedIn = session && session.auth_mode !== "disabled";
	const name = signedIn ? session.display_name?.split(" ")[0] : "";
	const question = text.trim();
	const datasets =
		catalog.data?.coverage === "complete" && !catalog.isError
			? catalog.data.items.length
			: undefined;

	const ask = () => {
		if (!question) return;
		const handled = requestAsk("", question);
		setUnavailable(!handled);
		// The chat has the question now.
		if (handled) setText("");
	};

	return (
		<div className="flex flex-1 flex-col items-center">
			<div aria-hidden="true" className="home-backdrop">
				<svg aria-hidden="true" viewBox="0 0 1400 800" preserveAspectRatio="none">
					<path d="M0 230C220 300 380 520 640 500S1060 190 1400 260V400C1100 330 900 560 640 590S230 420 0 370Z" />
					<path d="M0 640C260 600 420 420 720 400S1160 520 1400 480V640C1160 700 940 520 700 560S260 740 0 760Z" />
					<path d="M0 420C240 480 420 700 720 660S1120 470 1400 560V800H0Z" />
				</svg>
			</div>
			<div className="my-auto flex w-full max-w-3xl flex-col items-center gap-4 px-2 py-10 text-center motion-safe:animate-[chat-in_400ms_ease-out]">
				<Link href="/runs" className={`${PILL} min-h-9! text-[13px]`}>
					<span
						aria-hidden="true"
						className={`size-2 rounded-full ${failed === undefined ? "bg-muted" : failed ? "bg-bad" : "bg-ok"}`}
					/>
					{failed === undefined
						? "See how the latest jobs ran"
						: failed
							? `${failed} ${failed === 1 ? "job" : "jobs"} failed in the latest run`
							: "No job failed in its latest run"}
				</Link>
				<h1 className="text-[clamp(30px,3.2vw,48px)] leading-[1.12] tracking-tight">
					Hello{name ? ` ${name}` : ""}, what data are we{" "}
					<span className="text-accent">working on</span> today?
				</h1>
				<p className="max-w-[54ch] text-base">
					Ask about the catalog, the jobs or how a change is approved, or go straight to
					the data.
				</p>
				<div className="mt-2 flex flex-wrap justify-center gap-2.5">
					<Link href="/catalog" className={PILL}>
						<Search size={17} aria-hidden="true" className="text-accent" />
						{datasets === undefined
							? "Browse the data catalog"
							: `Browse ${datasets} datasets`}
					</Link>
					<Link href="/overview" className={PILL}>
						<CirclePlay size={17} aria-hidden="true" className="text-accent" />
						See the overview
					</Link>
					{GENERAL_STARTERS.map((starter, index) => {
						const Icon = STARTER_ICONS[index % STARTER_ICONS.length];
						return (
							<button
								key={starter}
								type="button"
								className={PILL}
								onClick={() => {
									setText(starter);
									box.current?.focus();
								}}
							>
								<Icon size={17} aria-hidden="true" className="text-accent" />
								{starter}
							</button>
						);
					})}
				</div>
			</div>
			<form
				className="sticky bottom-3 w-full max-w-[780px] pb-1"
				onSubmit={(event) => {
					event.preventDefault();
					ask();
				}}
			>
				{unavailable ? (
					<output className="glass mb-2 block rounded-lg px-4 py-2.5">
						Lil Nurdin can't chat right now.{" "}
						{signedIn
							? "Show Lil Nurdin with the button at the bottom right first."
							: "Chat needs a sign-in, which this preview does not have."}{" "}
						<Link href={`/catalog?q=${encodeURIComponent(question)}`} className="link">
							Search the catalog for these words
						</Link>
					</output>
				) : null}
				<div className="glass flex items-end gap-2 rounded-[28px] py-2.5 pr-2.5 pl-5 shadow-lg backdrop-blur-lg focus-within:border-accent">
					<textarea
						ref={box}
						rows={2}
						aria-label="Ask Lil Nurdin"
						placeholder="Ask Lil Nurdin about your data…"
						value={text}
						onChange={(event) => {
							setText(event.target.value);
							setUnavailable(false);
						}}
						onKeyDown={(event) => {
							if (event.key !== "Enter" || event.shiftKey) return;
							if (event.nativeEvent.isComposing) return;
							event.preventDefault();
							ask();
						}}
						className="max-h-36 min-h-12 flex-1 resize-none bg-transparent text-base outline-none! placeholder:text-muted"
					/>
					<button
						type="submit"
						aria-label="Open this question in the chat"
						title="Open this question in the chat"
						disabled={!question}
						className="grid size-10 shrink-0 place-items-center rounded-full bg-accent text-accent-ink disabled:opacity-50"
					>
						<ArrowUp size={19} aria-hidden="true" />
					</button>
				</div>
				<p className="pt-1.5 text-center text-xs">
					Your question opens in the chat, where you send it. Answers can be wrong.
				</p>
			</form>
		</div>
	);
}
