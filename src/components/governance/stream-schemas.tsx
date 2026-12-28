import Link from "next/link";
import { SampleTag, Tag } from "@/components/portal/tag";
import { toast } from "@/components/portal/toast";
import { newVersion } from "@/lib/sample/governance-contract";
import { SAMPLE_SCHEMAS } from "@/lib/sample/streams";

/** The Protobuf contracts of the streams. Example data: euis is not connected. */
export function StreamSchemas() {
	return (
		<section className="panel">
			<header>
				<h3 aria-level={2}>Domain</h3>
				<SampleTag />
				<Link href="/contracts/new" className="btn sm pri">
					+ New stream contract
				</Link>
			</header>
			<div className="tw">
				<table aria-label="Stream schemas">
					<thead>
						<tr>
							<th scope="col">Domain</th>
							<th scope="col">Latest tag</th>
							<th scope="col">Contents</th>
							<th scope="col">Descriptor</th>
							<th scope="col">Breaking</th>
							<th scope="col">Registry</th>
							<th scope="col">Owner</th>
							<th scope="col">
								<span className="vh">Actions</span>
							</th>
						</tr>
					</thead>
					<tbody>
						{SAMPLE_SCHEMAS.map((item) => (
							<tr key={item.domain}>
								<td className="mono">
									<b>{item.domain}</b>
								</td>
								<td className="mono">{item.tag}</td>
								<td>{item.msgs}</td>
								<td className="mono">{item.sha}</td>
								<td>
									<Tag tone={item.breaking.startsWith("ok") ? "ok" : "warn"}>
										{item.breaking}
									</Tag>
								</td>
								<td>
									<Tag tone={item.reg === "registered" ? "ok" : "warn"}>
										{item.reg}
									</Tag>
								</td>
								<td>{item.by}</td>
								<td>
									{newVersion(item.domain) ? (
										<Link
											href={`/contracts/new?version=${item.domain}`}
											className="btn sm text-center whitespace-normal"
										>
											New version
										</Link>
									) : (
										<button
											type="button"
											className="btn sm text-center whitespace-normal"
											onClick={() =>
												toast(
													"The version flow is simulated for mail-alert only",
												)
											}
										>
											New version
										</button>
									)}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
			<div className="pb muted">
				Messages in Kafka use raw Protobuf. Locked field numbers must not change. The data
				and statuses above are samples.
			</div>
		</section>
	);
}
