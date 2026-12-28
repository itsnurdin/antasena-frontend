"use client";

import Link from "next/link";
import { PageHead } from "@/components/portal/page-head";
import { DraftEditor } from "./record-form";
import { DISABLED_MESSAGE, NEXT_STEP, useSessionQuery } from "./records";

const STEPS = [
	["You record the proposal here", "It names the dataset, the change and the reason."],
	["A merge request is opened in Morax", "Antasena does not open it for you."],
	["A maintainer reviews and merges it", "Only then does the metadata change."],
];

export function MetadataChangePage() {
	const session = useSessionQuery();
	const disabled = session.data?.workflows_enabled === false;
	return (
		<>
			<PageHead
				title="Propose metadata change"
				aside={
					<Link href="/changes" className="btn">
						Change requests
					</Link>
				}
			>
				Ask for a better description, owner or column text of a dataset.{" "}
				{disabled ? DISABLED_MESSAGE : "The proposal is kept as a record."}
			</PageHead>
			{session.isError ? (
				<p role="alert" className="note">
					Session unavailable. Sign in again.
				</p>
			) : null}
			{session.data ? (
				<div
					className="split"
					style={{ gridTemplateColumns: "minmax(0,5fr) minmax(0,7fr)" }}
				>
					<section className="panel">
						<header>
							<h3 aria-level={2}>New proposal</h3>
						</header>
						<div className="pb">
							{disabled ? (
								<>
									<p className="note">{NEXT_STEP.metadata}</p>
									<p className="mt-2.5">
										<Link href="/catalog" className="link">
											Browse the data catalog
										</Link>
									</p>
								</>
							) : (
								<DraftEditor kind="metadata" session={session.data} />
							)}
						</div>
					</section>
					<section className="panel">
						<header>
							<h3 aria-level={2}>What happens next</h3>
						</header>
						<div className="pb">
							<div className="chk">
								{STEPS.map(([name, text], index) => (
									<div key={name}>
										<span className="dot idle">{index + 1}</span>
										<div>
											<b>{name}</b>
											<div className="muted">{text}</div>
										</div>
									</div>
								))}
							</div>
						</div>
					</section>
				</div>
			) : null}
		</>
	);
}
