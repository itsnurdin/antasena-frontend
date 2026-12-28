"use client";

import { type ReactNode, useState } from "react";
import { CursorSetting } from "@/components/cursor/cursor-setting";
import { PageTabs } from "@/components/governance/record-list";
import { PageHead } from "@/components/portal/page-head";
import { SampleTag } from "@/components/portal/tag";
import { sampleOnly, toast } from "@/components/portal/toast";
import { EpochTime } from "@/components/ui/epoch-time";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import type { Session } from "@/lib/operations-api";
import { SAMPLE_MCP_SESSIONS, SAMPLE_NOTIFICATIONS } from "@/lib/sample/privacy";
import { useUrlFilters } from "@/lib/use-url-filters";
import { FeedbackSummary } from "./feedback-summary";
import { McpSettings } from "./mcp-settings";
import { PermissionsPanel } from "./permissions-panel";
import { useSessionQuery } from "./records";
import { SessionUnavailable } from "./session-unavailable";

export function SettingsHeader() {
	return (
		<PageHead title="Settings">
			Profile, notifications, and connecting Claude to Antasena through MCP.
		</PageHead>
	);
}

/** Settings. The session is real and read-only; the BFF stores no personal settings. */
export function ProfilePage() {
	const { get, set } = useUrlFilters();
	const tab = get("tab") === "mcp" ? "mcp" : "profile";
	return (
		<>
			<SettingsHeader />
			<PageTabs
				label="Settings"
				items={[
					{ id: "profile", label: "Profile & notifications" },
					{ id: "mcp", label: "Antasena MCP" },
				]}
				value={tab}
				onChange={(id) => set({ tab: id === "mcp" ? id : "" })}
			/>
			{tab === "mcp" ? <McpSettings /> : <ProfileSettings />}
		</>
	);
}

function ProfileSettings() {
	const session = useSessionQuery();
	const { data } = session;
	return (
		<>
			<div className="grid2">
				<section className="panel">
					<header>
						<h3 aria-level={2}>Profile</h3>
					</header>
					{data ? (
						<Facts
							rows={[
								["Name", data.display_name || "Not provided"],
								["Email", data.email || "Not provided"],
								["Google domain", "Not reported by the session"],
								["Namespace", data.namespaces?.join(", ") || "None granted"],
								["Role", "Not connected, see permissions"],
							]}
						/>
					) : (
						<div className="pb">
							{session.isError ? (
								<SessionUnavailable
									error={session.error}
									onRetry={() => void session.refetch()}
								/>
							) : (
								<LoadingSkeleton label="Loading session…" />
							)}
						</div>
					)}
				</section>
				<section className="panel">
					<header>
						<h3 aria-level={2}>Notifications</h3>
						<SampleTag what="Example settings. This app sends no notifications." />
					</header>
					<div className="list">
						{SAMPLE_NOTIFICATIONS.map((item) => (
							<ExampleSwitch key={item.title} {...item} />
						))}
					</div>
				</section>
				<section className="panel">
					<header>
						<h3 aria-level={2}>MCP sessions</h3>
						<SampleTag what="Example sessions. Antasena has no MCP endpoint yet." />
					</header>
					<div className="list">
						{SAMPLE_MCP_SESSIONS.map((item) => (
							<div key={item.name}>
								<div className="grow">
									<b>{item.name}</b>
									<div className="muted">{item.seen}</div>
								</div>
								<button
									type="button"
									className="btn sm"
									aria-label={`Revoke ${item.name}`}
									onClick={() => sampleOnly("Revoke")}
								>
									Revoke
								</button>
							</div>
						))}
					</div>
					<div className="pb muted">
						No static tokens. Sessions use the same sign-in and can be revoked at any
						time.
					</div>
				</section>
				<section className="panel">
					<header>
						<h3 aria-level={2}>Assistant</h3>
						<SampleTag what="An example setting. It does not change what Lil Nurdin reads." />
					</header>
					<div className="list">
						<ExampleSwitch
							title="Let the assistant read catalog schemas"
							text="Only schemas and descriptions. Data rows are never sent to the model"
							on
						/>
						<div>
							<div className="grow muted">
								Every draft is recorded in the audit log with a hash of the prompt,
								not its full text.
							</div>
						</div>
					</div>
				</section>
				<CursorSetting />
			</div>
			{data ? (
				<>
					<SessionPanel session={data} />
					<PermissionsPanel session={data} />
					{data.permissions?.includes("audit:read") ? <FeedbackSummary /> : null}
				</>
			) : null}
		</>
	);
}

function Facts({ rows }: { rows: [label: string, value: ReactNode][] }) {
	return (
		<dl className="list">
			{rows.map(([label, value]) => (
				<div key={label}>
					<dt className="muted w-[130px] flex-none">{label}</dt>
					<dd className="grow wrap-anywhere">{value}</dd>
				</div>
			))}
		</dl>
	);
}

/** A switch of the design with nothing behind it: it moves on screen and says so. */
function ExampleSwitch({ title, text, on: first }: { title: string; text: string; on: boolean }) {
	const [on, setOn] = useState(first);
	return (
		<div>
			<div className="grow">
				<b>{title}</b>
				<div className="muted">{text}</div>
			</div>
			<button
				type="button"
				className="chip"
				aria-pressed={on}
				onClick={() => {
					setOn(!on);
					toast(`${title}: sample only, nothing was saved`);
				}}
			>
				<span className="vh">{title}</span>
				<span aria-hidden="true">{on ? "On" : "Off"}</span>
			</button>
		</div>
	);
}

function SessionPanel({ session }: { session: Session }) {
	return (
		<section className="panel">
			<header>
				<h3 aria-level={2}>Session</h3>
			</header>
			<Facts
				rows={[
					["Person ID", session.person_id],
					[
						"Sign-in",
						session.auth_mode === "disabled"
							? "Preview · no sign-in"
							: "Organizational sign-in (OIDC)",
					],
					[
						"Access token ends",
						typeof session.access_expires_at === "number" ? (
							<>
								<EpochTime seconds={session.access_expires_at} />, refreshed
								automatically while you are active
							</>
						) : (
							"No expiry (preview identity)"
						),
					],
					["Request records", session.workflows_enabled ? "enabled" : "disabled"],
				]}
			/>
			<div className="pb muted">
				Antasena stores no personal settings or notification preferences.
				{session.auth_mode === "disabled"
					? null
					: " Sign out from the account button at the foot of the menu."}
			</div>
		</section>
	);
}
