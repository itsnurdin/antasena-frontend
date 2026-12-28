import { PageHead } from "@/components/portal/page-head";
import { SampleTag, Tag, type Tone } from "@/components/portal/tag";
import { Breakable } from "@/components/ui/breakable";
import { DECISIONS, type Decision, OUTSIDE_WORK, SPIKES, USE_CASES } from "./coverage-data";
import { Points } from "./points";

const TONES: Record<Decision[2], Tone> = { decided: "ok", proposed: "info", open: "warn" };

export function CoverageView() {
	return (
		<>
			<PageHead
				title="Coverage"
				aside={
					<div className="chips justify-end">
						<Tag tone="info">{USE_CASES.length} use cases</Tag>
						<SampleTag what="Example content from the design." />
					</div>
				}
			>
				Traces needs to pages, phases, and sections of the decision record. Used to make
				sure no function is missed.
			</PageHead>
			<section className="panel">
				<header>
					<h3 aria-level={2}>Use cases</h3>
				</header>
				<div className="tw">
					<table aria-label="Use cases">
						<thead>
							<tr>
								<th scope="col">Area</th>
								<th scope="col">Case</th>
								<th scope="col">Page</th>
								<th scope="col">Phase</th>
								<th scope="col">Source</th>
							</tr>
						</thead>
						<tbody>
							{USE_CASES.map(([area, name, page, phase, source]) => (
								<tr key={name}>
									<td>
										<Tag tone="acc">{area}</Tag>
									</td>
									<td>{name}</td>
									<td>{page}</td>
									<td className="mono">{phase}</td>
									<td className="mono muted">
										<Breakable text={source} />
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</section>
			<div className="grid2">
				<section className="panel">
					<header>
						<h3 aria-level={2}>Decisions</h3>
					</header>
					<div className="list">
						{DECISIONS.map(([id, text, state]) => (
							<div key={id}>
								<span className="mono w-[34px] flex-none">
									<b>{id}</b>
								</span>
								<div className="grow">{text}</div>
								<Tag tone={TONES[state]}>{state}</Tag>
							</div>
						))}
					</div>
				</section>
				<div className="grid content-start gap-[18px]">
					<section className="panel">
						<header>
							<h3 aria-level={2}>Spikes that must pass</h3>
						</header>
						<div className="pb chk">
							<Points items={SPIKES} mark="?" tone="idle" />
						</div>
					</section>
					<section className="panel">
						<header>
							<h3 aria-level={2}>Not an interface, but needed</h3>
						</header>
						<div className="pb chk">
							<Points items={OUTSIDE_WORK} mark="•" tone="idle" />
						</div>
					</section>
				</div>
			</div>
			<section className="panel">
				<header>
					<h3 aria-level={2}>Limits of this page</h3>
				</header>
				<div className="pb muted">
					The cases, phases, decisions and statuses on this page are samples from the
					design of the portal. They are not read from morax, the catalog, dvalin or
					GitLab, and they do not say what works on this platform today. A page with
					example content carries the Sample tag.
				</div>
			</section>
		</>
	);
}
