import { useId, useState } from "react";
import { Detail } from "@/components/portal/split";
import { SampleTag } from "@/components/portal/tag";
import { Breakable } from "@/components/ui/breakable";

/** The planned request form. The PII service does not run, so nothing can be sent or saved. */
export function RevealForm({
	panelId,
	columns,
	wanted,
}: {
	panelId: string;
	/** `database.table.column` of the reader's namespace; undefined while they are not known. */
	columns?: string[];
	/** The column the reader came from. */
	wanted: string;
}) {
	const id = useId();
	const [chosen, setChosen] = useState(wanted);
	const column = columns?.includes(chosen) ? chosen : (columns?.[0] ?? "");
	return (
		<Detail
			icon="pii"
			title="Reveal values"
			tags={<SampleTag what="An example form. It sends and saves nothing." />}
			sections
			panelId={panelId}
		>
			<div className="chk">
				<div>
					<span className="dot bad" aria-hidden="true">
						!
					</span>
					<div>
						<b>The PII service is not running yet</b>
						<div className="muted">
							No value can be revealed here until Mechanism C is opened. The form
							below is a screen design, its button is disabled.
						</div>
					</div>
				</div>
			</div>
			<div className="form">
				<div className="field">
					<label htmlFor={`${id}-column`}>Table and column</label>
					<select
						id={`${id}-column`}
						value={column}
						onChange={(event) => setChosen(event.target.value)}
					>
						{columns?.length ? (
							columns.map((name) => <option key={name}>{name}</option>)
						) : (
							<option value="">
								{columns
									? "(no PII columns to reveal in this namespace)"
									: "(the declared columns are not loaded)"}
							</option>
						)}
					</select>
				</div>
				<div className="field">
					<label htmlFor={`${id}-time`}>Duration</label>
					<select id={`${id}-time`}>
						<option>1 hour</option>
						<option>4 hours</option>
						<option>8 hours (maximum)</option>
					</select>
					<small>At most 100 values per grant. Can be revoked before it ends.</small>
				</div>
				<div className="field full">
					<label htmlFor={`${id}-reason`}>Reason and related ticket</label>
					<textarea
						id={`${id}-reason`}
						rows={3}
						placeholder="Required. Read by the data owner and rbac-admin."
					/>
				</div>
				<div className="full">
					<button
						type="button"
						className="btn pri"
						disabled
						title="Waiting for the PII service"
					>
						Submit reveal request
					</button>
				</div>
			</div>
			<div>
				<h3>Active grants</h3>
				<div className="list">
					<div>
						<div className="grow muted">
							None yet. Sample once the service is live:{" "}
							<span className="mono">
								<Breakable text="netops_silver.ticket_detail.requester_name" />
							</span>{" "}
							· ends in 2 hours · approved by the netops data owner and one rbac-admin
						</div>
						<button type="button" className="btn sm" disabled>
							Revoke
						</button>
					</div>
				</div>
			</div>
		</Detail>
	);
}
