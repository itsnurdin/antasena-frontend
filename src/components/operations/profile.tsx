"use client";

import { useQuery } from "@tanstack/react-query";
import { PageTitle } from "@/components/ui/page-title";
import { LoadingSkeleton } from "@/components/ui/skeleton";
import { operationsApi, type Session } from "@/lib/operations-api";
import { describePermission } from "@/lib/permissions";
import { FeedbackSummary } from "./feedback-summary";

function useSession() {
	return useQuery({ queryKey: ["session"], queryFn: operationsApi.session, retry: false });
}

function SessionUnavailable({ onRetry }: { onRetry: () => void }) {
	return (
		<div role="alert" className="rounded-md border border-bad bg-bad-soft p-3">
			<p className="font-semibold">Session unavailable</p>
			<p className="mt-1 text-sm">
				Your permissions could not be read, so none are shown. This is not the same as
				having none.
			</p>
			<button type="button" className="mt-2 underline" onClick={onRetry}>
				Retry
			</button>
		</div>
	);
}

/** Effective application policy: what the permissions mean, and the namespaces they apply to. */
export function PermissionsView({ session }: { session: Session }) {
	// A malformed session must not crash the page: absent lists read as empty.
	const permissions = Array.isArray(session.permissions) ? session.permissions : [];
	const namespaces = Array.isArray(session.namespaces) ? session.namespaces : [];
	return (
		<div className="space-y-4">
			<p role="note" className="text-sm text-muted">
				Effective application policy only. These are not actual database, storage or BI
				grants, and there is no approve permission in Antasena.
			</p>
			<section>
				<h2 className="mb-2 text-lg font-semibold">Permissions</h2>
				{permissions.length ? (
					<div className="overflow-x-auto rounded-lg border border-line bg-surface">
						<table aria-label="Your permissions" className="w-full text-left text-sm">
							<thead className="border-b border-line text-accent">
								<tr>
									<th className="px-4 py-3 font-medium">Permission</th>
									<th className="px-4 py-3 font-medium">What it lets you do</th>
								</tr>
							</thead>
							<tbody>
								{permissions.map((permission) => {
									const info = describePermission(permission);
									return (
										<tr
											key={permission}
											className="border-b border-line align-top last:border-0"
										>
											<td className="px-4 py-3">
												<div className="font-mono text-ink">
													{permission}
												</div>
												{info.known ? (
													<div className="text-xs text-muted">
														{info.label}
													</div>
												) : null}
											</td>
											<td className="px-4 py-3">{info.meaning}</td>
										</tr>
									);
								})}
							</tbody>
						</table>
					</div>
				) : (
					<p className="text-sm text-muted">
						No permissions are granted to this identity.
					</p>
				)}
			</section>
			<section>
				<h2 className="mb-2 text-lg font-semibold">Namespaces</h2>
				{namespaces.length ? (
					<ul aria-label="Your namespaces" className="flex flex-wrap gap-2">
						{namespaces.map((namespace) => (
							<li
								key={namespace}
								className="rounded-full border border-line px-3 py-1 font-mono text-xs"
							>
								{namespace}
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

function iso(epochSeconds: number): string {
	return `${new Date(epochSeconds * 1000).toISOString().replace("T", " ").slice(0, 16)} UTC`;
}

/** Settings > Profile & session. Read-only: the BFF stores no per-user settings. */
export function ProfilePage() {
	const session = useSession();
	return (
		<section className="space-y-5">
			<PageTitle eyebrow="SETTINGS" title="Profile & session" />
			{session.isPending ? (
				<LoadingSkeleton label="Loading session…" />
			) : session.isError ? (
				<SessionUnavailable onRetry={() => void session.refetch()} />
			) : (
				<>
					<dl className="grid grid-cols-1 gap-x-4 gap-y-3 rounded-lg border border-line p-4 text-sm sm:grid-cols-[180px_minmax(0,1fr)] [&>dd]:min-w-0 [&>dd]:break-words">
						<dt className="text-muted">Name</dt>
						<dd>{session.data.display_name || "Not provided"}</dd>
						<dt className="text-muted">E-mail</dt>
						<dd>{session.data.email || "Not provided"}</dd>
						<dt className="text-muted">Person ID</dt>
						<dd className="font-mono text-xs">{session.data.person_id}</dd>
						<dt className="text-muted">Sign-in</dt>
						<dd>
							{session.data.auth_mode === "disabled"
								? "Preview · no sign-in"
								: "Organizational sign-in (OIDC)"}
						</dd>
						<dt className="text-muted">Access token ends</dt>
						<dd>
							{typeof session.data.access_expires_at === "number"
								? `${iso(session.data.access_expires_at)}, refreshed automatically while you are active`
								: "No expiry (preview identity)"}
						</dd>
						<dt className="text-muted">Record-only requests</dt>
						<dd>{session.data.workflows_enabled ? "enabled" : "disabled"}</dd>
					</dl>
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
		<section className="space-y-3">
			<PageTitle eyebrow="ACCESS" title="My roles & permissions" />
			{session.isPending ? (
				<LoadingSkeleton label="Loading policy…" />
			) : session.isError ? (
				<SessionUnavailable onRetry={() => void session.refetch()} />
			) : (
				<PermissionsView session={session.data} />
			)}
		</section>
	);
}
