import type { ReactNode } from "react";
import { Tag } from "@/components/portal/tag";
import { SAMPLE_GATEWAYS, SAMPLE_PIPELINES } from "@/lib/sample/streams";

function InfoTable({
	title,
	columns,
	note,
	children,
}: {
	title: string;
	columns: string[];
	note: string;
	children: ReactNode;
}) {
	return (
		<section className="panel">
			<header>
				<h3 aria-level={2}>{title}</h3>
				<Tag tone="info">info and health only</Tag>
			</header>
			<div className="tw">
				<table aria-label={title}>
					<thead>
						<tr>
							{columns.map((column) => (
								<th key={column} scope="col">
									{column}
								</th>
							))}
						</tr>
					</thead>
					<tbody>{children}</tbody>
				</table>
			</div>
			<div className="pb muted">{note}</div>
		</section>
	);
}

export function GatewayTable() {
	return (
		<InfoTable
			title="Egeria data gateway"
			columns={["Endpoint", "Source", "Target topic", "Auth", "Rate", "Status"]}
			note="Egeria is the HTTP entry point from applications to Kafka (the Raccoon equivalent). Antasena only shows its status. Endpoints and sources are added directly in the ingest-collector repo."
		>
			{SAMPLE_GATEWAYS.map((gateway) => (
				<tr key={gateway.name}>
					<td className="mono">{gateway.name}</td>
					<td>{gateway.src}</td>
					<td className="mono">{gateway.topic}</td>
					<td>{gateway.auth}</td>
					<td>
						{gateway.rate}
						<div className="muted">{gateway.last}</div>
					</td>
					<td>
						<Tag tone="ok">healthy</Tag>
					</td>
				</tr>
			))}
		</InfoTable>
	);
}

export function PipelineTable() {
	return (
		<InfoTable
			title="Flink pipelines"
			columns={["Pipeline", "Topic", "Job", "ArgoCD", "Checkpoint", "Status"]}
			note="Pipelines are created and changed in the new-flink-deployment repo through ArgoCD. Antasena changes nothing here."
		>
			{SAMPLE_PIPELINES.map((pipeline) => {
				const healthy = pipeline.health === "ok";
				return (
					<tr key={pipeline.name}>
						<td>
							<div className="mono">{pipeline.name}</div>
							{pipeline.note ? (
								<div className="muted max-w-[46ch]">{pipeline.note}</div>
							) : null}
						</td>
						<td className="mono">{pipeline.topic}</td>
						<td>
							<Tag tone={pipeline.state === "RUNNING" ? "ok" : "bad"}>
								{pipeline.state}
							</Tag>
						</td>
						<td>
							<Tag tone={pipeline.argo === "Synced" ? "ok" : "warn"}>
								{pipeline.argo}
							</Tag>
						</td>
						<td>{pipeline.ckpt}</td>
						<td>
							<Tag tone={healthy ? "ok" : "warn"}>
								{healthy ? "healthy" : "need attention"}
							</Tag>
						</td>
					</tr>
				);
			})}
		</InfoTable>
	);
}
