import { PageHead } from "@/components/portal/page-head";
import { SampleTag } from "@/components/portal/tag";
import { Points } from "./points";
import { PHASES, PRINCIPLES } from "./roadmap-data";

export function RoadmapView() {
	return (
		<>
			<PageHead title="Roadmap" aside={<SampleTag what="Example plan from the design." />}>
				Which pages ship in which phase, following the decision record of 2026-10-08. Each
				phase needs its own operator GO.
			</PageHead>
			<section className="panel">
				<div className="tw">
					<table aria-label="Phases">
						<thead>
							<tr>
								<th scope="col">Phase</th>
								<th scope="col">Name</th>
								<th scope="col">Contents</th>
								<th scope="col">Page</th>
							</tr>
						</thead>
						<tbody>
							{PHASES.map(([id, name, contents, pages]) => (
								<tr key={id}>
									<td className="mono">
										<b>{id}</b>
									</td>
									<td>{name}</td>
									<td>{contents}</td>
									<td>{pages}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</section>
			<section className="panel">
				<header>
					<h3 aria-level={2}>Principles that apply to every page</h3>
				</header>
				<div className="pb chk">
					<Points items={PRINCIPLES} mark="✓" tone="ok" />
				</div>
			</section>
		</>
	);
}
