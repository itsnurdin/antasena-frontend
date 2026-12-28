import { Detail, SectionRail } from "@/components/portal/split";
import { SampleTag } from "@/components/portal/tag";
import { sampleOnly } from "@/components/portal/toast";
import { Breakable } from "@/components/ui/breakable";
import { type SampleStream, streamContract, streamId } from "@/lib/sample/governance-streams";
import { Dot } from "./check-list";
import { KeyValues } from "./record-list";

/** The contract of an example stream. */
export function StreamContract({ stream }: { stream: SampleStream }) {
	const contract = streamContract(stream);
	const id = streamId(stream);
	return (
		<>
			<SectionRail
				items={[
					{ id: "stream-schema", label: "Schema", icon: "cols" },
					{ id: "stream-ownership", label: "Ownership", icon: "access" },
					{ id: "stream-service", label: "Service level", icon: "hist" },
					{ id: "stream-rules", label: "Rules", icon: "quality" },
					{ id: "stream-privacy", label: "Privacy", icon: "lock" },
				]}
			/>
			<Detail
				icon="contracts"
				title={<Breakable text={id} />}
				label={id}
				tags={<SampleTag />}
				sections
				actions={
					<>
						<div className="min-w-0">
							<div className="muted">Contract v1 · source: {contract.source}</div>
						</div>
						<button
							type="button"
							className="btn sm"
							onClick={() => sampleOnly("Propose change")}
						>
							Propose change
						</button>
					</>
				}
			>
				<div id="stream-schema">
					<h3>Schema</h3>
					<KeyValues rows={contract.schema} />
				</div>
				<div id="stream-ownership">
					<h3>Ownership</h3>
					<KeyValues rows={contract.owner} />
				</div>
				<div id="stream-service">
					<h3>Service level</h3>
					<KeyValues rows={contract.sla} />
				</div>
				<div id="stream-rules">
					<h3>Quality rules</h3>
					<div className="chk">
						{contract.rules.map((rule) => (
							<div key={rule}>
								<Dot state="ok" />
								<span className="mono">{rule}</span>
							</div>
						))}
					</div>
				</div>
				<div id="stream-privacy">
					<h3>Privacy</h3>
					<KeyValues rows={contract.privacy} />
				</div>
			</Detail>
		</>
	);
}
