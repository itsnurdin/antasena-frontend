"use client";

import { useQuery } from "@tanstack/react-query";
import { Tag } from "@/components/catalog/badges";
import { EpochTime } from "@/components/ui/epoch-time";
import { LoadError } from "@/components/ui/load-error";
import { PageTitle } from "@/components/ui/page-title";
import { ScrollArea } from "@/components/ui/scroll-area";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { operationsApi, type Session } from "@/lib/operations-api";
import { describePermission } from "@/lib/permissions";
import { FeedbackSummary } from "./feedback-summary";

function useSession() {
	return useQuery({ queryKey: ["session"], queryFn: operationsApi.session, retry: false });
}

function SessionUnavailable({ error, onRetry }: { error: unknown; onRetry: () => void }) {
	return (
		<LoadError
			title="Session unavailable"
			subject="your session"
			error={error}
			message="Your permissions could not be read, so none are shown. This is not the same as having none."
			onRetry={onRetry}
		/>
	);
}

const POLICY_NOTE =
	"Effective application policy only. These are not actual database, storage or BI grants, and there is no approve permission in Antasena.";

/** Effective application policy: what the permissions mean, and the namespaces they apply to. */
export function PermissionsView({ session }: { session: Session }) {
	// A malformed session must not crash the page: absent lists read as empty.
	const permissions = Array.isArray(session.permissions) ? session.permissions : [];
	const namespaces = Array.isArray(session.namespaces) ? session.namespaces : [];
	return (
		<div className="space-y-4">
			<section>
				<h2 className="mb-2">Permissions</h2>
				{permissions.length ? (
					<ScrollArea label="Your permissions, scrollable" className="card">
						<table aria-label="Your permissions" className="metadata-table">
							<thead>
								<tr>
									<th scope="col">Permission</th>
									<th scope="col">What it lets you do</th>
								</tr>
							</thead>
							<tbody>
								{permissions.map((permission) => {
									const info = describePermission(permission);
									return (
										<tr key={permission}>
											<td>
												<div className="text-ink">{permission}</div>
												{info.known ? (
													<div className="text-xs text-muted">
														{info.label}
													</div>
												) : null}
											</td>
											<td>{info.meaning}</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</ScrollArea>
				) : (
					<p className="text-sm text-muted">
						No permissions are granted to this identity.
					</p>
				)}
			</section>
			<section>
				<h2 className="mb-2">Namespaces</h2>
				{namespaces.length ? (
					<ul aria-label="Your namespaces" className="flex flex-wrap gap-2">
						{namespaces.map((namespace) => (
							<li key={namespace}>
								<Tag>{namespace}</Tag>
							</li>
						))}
					</ul>
				) : (
					<p className="text-sm text-muted">
						No namespaces are granted to this identity.
					</p>
				)}
			</section>
		</div>
	);
}

/** Settings > Profile & session. Read-only: the BFF stores no per-user settings. */
export function ProfilePage() {
	const session = useSession();
	return (
		<section className="space-y-4">
			<PageTitle title="Profile & session" />
			{session.isPending ? (
				<LoadingSkeleton label="Loading session…" />
			) : session.isError ? (
				<SessionUnavailable error={session.error} onRetry={() => void session.refetch()} />
			) : (
				<>
					<dl className="grid grid-cols-1 gap-x-4 gap-y-3 card p-5 text-sm sm:grid-cols-[180px_minmax(0,1fr)] [&>dd]:min-w-0 [&>dd]:break-words">
						<dt className="text-muted">Name</dt>
						<dd>{session.data.display_name || "Not provided"}</dd>
						<dt className="text-muted">E-mail</dt>
						<dd>{session.data.email || "Not provided"}</dd>
						<dt className="text-muted">Person ID</dt>
						<dd>{session.data.person_id}</dd>
						<dt className="text-muted">Sign-in</dt>
						<dd>
							{session.data.auth_mode === "disabled"
								? "Preview · no sign-in"
								: "Organizational sign-in (OIDC)"}
						</dd>
						<dt className="text-muted">Access token ends</dt>
						<dd>
							{typeof session.data.access_expires_at === "number" ? (
								<>
									<EpochTime seconds={session.data.access_expires_at} />,
									refreshed automatically while you are active
								</>
							) : (
								"No expiry (preview identity)"
							)}
						</dd>
						<dt className="text-muted">Record-only requests</dt>
						<dd>{session.data.workflows_enabled ? "enabled" : "disabled"}</dd>
					</dl>
					<p role="note" className="text-muted">
						{POLICY_NOTE}
					</p>
					<PermissionsView session={session.data} />
					{session.data.permissions?.includes("audit:read") ? <FeedbackSummary /> : null}
					<p className="text-sm text-muted">
						Antasena stores no personal settings or notification preferences. Sign out
						from the bar at the top of the page.
					</p>
				</>
			)}
		</section>
	);
}

/** Roles & permissions: the same readable policy view, under its own heading. */
export function PolicyPage() {
	const session = useSession();
	return (
		<section className="space-y-4">
			<PageTitle title="Roles & permissions">
				<p role="note">{POLICY_NOTE}</p>
			</PageTitle>
			{session.isPending ? (
				<LoadingSkeleton label="Loading policy…" />
			) : session.isError ? (
				<SessionUnavailable error={session.error} onRetry={() => void session.refetch()} />
			) : (
				<PermissionsView session={session.data} />
			)}
		</section>
	);
}
