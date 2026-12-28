import { PlanLines } from "@/components/governance/plan-lines";
import { Yaml } from "@/components/governance/yaml";
import { SampleTag, Tag } from "@/components/portal/tag";
import { Breakable } from "@/components/ui/breakable";
import { ScrollArea } from "@/components/ui/scroll-area";
import { MCP_COMMAND, MCP_SAFEGUARDS, MCP_TOOLS } from "@/lib/sample/privacy";

const TONE = { read: "ok", draft: "info", write: "warn" } as const;
const PLANNED = "Planned. Antasena has no MCP endpoint yet.";

/** The planned MCP endpoint. Nothing here connects anything or asks for a token. */
export function McpSettings() {
	return (
		<div className="grid2">
			<section className="panel">
				<header>
					<h3 aria-level={2}>Tools</h3>
					<SampleTag what={PLANNED} />
					<span className="muted">{MCP_TOOLS.length} tools</span>
				</header>
				<ScrollArea label="Planned MCP tools, scrollable" className="tw">
					<table aria-label="Planned MCP tools">
						<thead>
							<tr>
								<th scope="col">Tools</th>
								<th scope="col">Type</th>
								<th scope="col">Function</th>
							</tr>
						</thead>
						<tbody>
							{MCP_TOOLS.map((tool) => (
								<tr key={tool.name}>
									<td className="mono">
										<Breakable text={tool.name} />
									</td>
									<td>
										<Tag tone={TONE[tool.type]}>{tool.type}</Tag>
									</td>
									<td>{tool.does}</td>
								</tr>
							))}
						</tbody>
					</table>
				</ScrollArea>
			</section>
			<div className="grid content-start gap-[18px]">
				<section className="panel">
					<header>
						<h3 aria-level={2}>Connect Claude</h3>
						<SampleTag what={PLANNED} />
					</header>
					<div className="pb">
						<Yaml text={MCP_COMMAND} label="Example command" />
						<p className="muted mt-2">
							Sign-in uses the same Google account. No static tokens. The address
							above is a sample.
						</p>
					</div>
				</section>
				<section className="panel">
					<header>
						<h3 aria-level={2}>Safeguards</h3>
						<SampleTag what={PLANNED} />
					</header>
					<div className="pb chk">
						<PlanLines lines={MCP_SAFEGUARDS.map((text) => ["ok", text])} />
					</div>
				</section>
			</div>
		</div>
	);
}
