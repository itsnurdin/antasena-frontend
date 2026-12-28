"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { PlanLines } from "@/components/governance/plan-lines";
import { Yaml } from "@/components/governance/yaml";
import { PageHead } from "@/components/portal/page-head";
import { Detail, Duo, type RailItem, TabRail } from "@/components/portal/split";
import { SampleTag, Tag } from "@/components/portal/tag";
import { Breakable } from "@/components/ui/breakable";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import {
	SAMPLE_GROUP_YAML,
	SAMPLE_ROLES,
	SAMPLE_SECRETS,
	SYSTEM_ACCESS,
	SYSTEM_NOTES,
} from "@/lib/sample/privacy";
import { useUrlFilters } from "@/lib/use-url-filters";
import { PermissionsPanel } from "./permissions-panel";
import { useSessionQuery } from "./records";
import { SessionUnavailable } from "./session-unavailable";

const PANEL = "roles-panel";
const TABS: RailItem[] = [
	{ id: "registry", label: "Role registry", icon: "acc_roles" },
	{ id: "systems", label: "Access per system", icon: "resources" },
	{ id: "secrets", label: "Secrets & resources", icon: "lock" },
];

export function RolesHeader() {
	return (
		<PageHead title="Roles & permissions" aside={<Tag tone="warn">rbac-api not connected</Tag>}>
			Roles per namespace, what each role can do in each system, and the registered secrets
			and resources. Role changes go through Request access.
		</PageHead>
	);
}

/** The planned role registry (examples) and, below it, what this session really may do. */
export function PolicyPage() {
	const { get, set } = useUrlFilters();
	const session = useSessionQuery();
	const tab = TABS.some((item) => item.id === get("tab")) ? get("tab") : "registry";
	return (
		<>
			<RolesHeader />
			<Duo
				rail={
					<TabRail
						label="Roles & permissions"
						items={TABS}
						value={tab}
						onChange={(id) => set({ tab: id === "registry" ? "" : id })}
						panelId={PANEL}
					/>
				}
				detail={
					tab === "systems" ? (
						<SystemAccess />
					) : tab === "secrets" ? (
						<Secrets />
					) : (
						<Registry />
					)
				}
			/>
			{session.data ? (
				<PermissionsPanel session={session.data} />
			) : (
				<section className="panel">
					<header>
						<h3 aria-level={2}>Your permissions</h3>
					</header>
					<div className="pb">
						{session.isError ? (
							<SessionUnavailable
								error={session.error}
								onRetry={() => void session.refetch()}
							/>
						) : (
							<LoadingSkeleton label="Loading policy…" />
						)}
					</div>
				</section>
			)}
		</>
	);
}

function SampleTable({ label, children }: { label: string; children: ReactNode }) {
	return (
		<ScrollArea label={`${label}, scrollable`} className="tw">
			<table aria-label={label}>{children}</table>
		</ScrollArea>
	);
}

function Registry() {
	return (
		<Detail
			icon="acc_roles"
			title="Role registry"
			tags={
				<SampleTag what="Example people and roles. The rbac database is not connected." />
			}
			panelId={PANEL}
			head={
				<SampleTable label="Example role registry">
					<thead>
						<tr>
							<th scope="col">User</th>
							<th scope="col">Namespace</th>
							<th scope="col">Role</th>
							<th scope="col">Valid until</th>
							<th scope="col">
								<span className="sr-only">Action</span>
							</th>
						</tr>
					</thead>
					<tbody>
						{SAMPLE_ROLES.map((row) => (
							<tr key={row.user}>
								<td className="mono">
									<Breakable text={row.user} />
								</td>
								<td>{row.namespace}</td>
								<td>
									<span className="inline-flex flex-wrap gap-1">
										{row.roles.map((role) => (
											<Tag key={role} tone="acc">
												{role}
											</Tag>
										))}
									</span>
								</td>
								<td className="mono">{row.until}</td>
								<td>
									<Link href="/access/request" className="btn sm">
										Request a change
									</Link>
								</td>
							</tr>
						))}
					</tbody>
				</SampleTable>
			}
		>
			<p className="muted mb-2">
				People and memberships live in the rbac database and only change through approved
				requests. Git keeps only the structure, for example the group below.
			</p>
			<Yaml text={SAMPLE_GROUP_YAML} label="Example group file" />
		</Detail>
	);
}

function SystemAccess() {
	return (
		<Detail
			icon="acc_roles"
			title="Access per system"
			tags={<SampleTag what="The planned roles of each system. Not read from the systems." />}
			panelId={PANEL}
			head={
				<SampleTable label="Planned access per system">
					<thead>
						<tr>
							<th scope="col">System</th>
							<th scope="col">viewer</th>
							<th scope="col">author</th>
							<th scope="col">approver</th>
							<th scope="col">Who enforces it</th>
							<th scope="col">Phase</th>
						</tr>
					</thead>
					<tbody>
						{SYSTEM_ACCESS.map((row) => (
							<tr key={row.system}>
								<td>
									<b>{row.system}</b>
								</td>
								<td>{row.viewer}</td>
								<td>{row.author}</td>
								<td>{row.approver}</td>
								<td className="muted">{row.enforcedBy}</td>
								<td>
									<Tag tone={row.tone}>{row.phase}</Tag>
								</td>
							</tr>
						))}
					</tbody>
				</SampleTable>
			}
		>
			<div className="chk">
				<PlanLines lines={SYSTEM_NOTES} />
			</div>
		</Detail>
	);
}

function Secrets() {
	return (
		<Detail
			icon="acc_roles"
			title="Secrets & resources"
			tags={<SampleTag what="Example names. No secret store is connected." />}
			panelId={PANEL}
		>
			<p className="muted mb-2.5">Names only. Secret values are never shown.</p>
			<div className="chk">
				{SAMPLE_SECRETS.map((secret) => (
					<div key={secret.name}>
						<span className="dot ok" aria-hidden="true">
							✓
						</span>
						<div>
							<b className="mono">{secret.name}</b>
							<div className="muted">{secret.use}</div>
						</div>
					</div>
				))}
			</div>
			<p className="muted mt-2.5">
				Note: one DATASTORE_CLICKHOUSE secret per project, so namespaces in one project
				share a ClickHouse identity.
			</p>
		</Detail>
	);
}
