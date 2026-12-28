import Link from "next/link";
import type { ReactNode } from "react";
import { SampleTag, Tag } from "@/components/portal/tag";
import { Breakable } from "@/components/ui/breakable";
import { ScrollArea } from "@/components/ui/scroll-area";
import { SAMPLE_ROLES, SAMPLE_USAGE } from "@/lib/sample/catalog";

function NotThisTable({ children }: { children: ReactNode }) {
	return (
		<p className="mb-2.5">
			<SampleTag /> <span className="muted">{children}</span>
		</p>
	);
}

export function UsageTab() {
	return (
		<>
			<NotThisTable>Not about this table. Usage readings are not connected.</NotThisTable>
			<div className="list">
				{SAMPLE_USAGE.map((row) => (
					<div key={row.kind}>
						<div className="grow">
							<b>{row.kind}</b>
							<div className="muted">{row.name}</div>
						</div>
						<span className="muted">{row.amount}</span>
					</div>
				))}
			</div>
			<p className="muted mt-2">
				Usage will come from Metabase and the ClickHouse query log. Useful before you change
				or delete a table.
			</p>
		</>
	);
}

export function AccessTab() {
	return (
		<>
			<NotThisTable>
				Not about this table. Antasena cannot verify your effective access.
			</NotThisTable>
			<ScrollArea label="Example roles" className="tw">
				<table>
					<thead>
						<tr>
							<th scope="col">Role (rbac)</th>
							<th scope="col">Scope</th>
							<th scope="col">Members</th>
							<th scope="col">Enforced (system.grants)</th>
						</tr>
					</thead>
					<tbody>
						{SAMPLE_ROLES.map((row) => (
							<tr key={row.role}>
								<td className="mono">
									<Breakable text={row.role} />
								</td>
								<td>{row.scope}</td>
								<td>{row.members}</td>
								<td>
									<Tag tone={row.tone}>{row.enforced}</Tag>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</ScrollArea>
			<div className="mt-2.5 flex flex-wrap gap-2">
				<Link href="/access/request" className="btn sm pri">
					Request access
				</Link>
			</div>
			<p className="muted mt-2">
				Request records track what was submitted. They do not grant access or confirm a
				permission downstream. Roles are declared by data facts (domain, tier,
				classification), not as a list of tables.
			</p>
		</>
	);
}
