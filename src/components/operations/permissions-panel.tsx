import { Tag } from "@/components/portal/tag";
import { ScrollArea } from "@/components/ui/scroll-area";
import type { Session } from "@/lib/operations-api";
import { describePermission } from "@/lib/permissions";

/** Effective application policy: what the permissions mean, and the namespaces they apply to. */
export function PermissionsPanel({ session }: { session: Session }) {
	// A malformed session must not crash the page: absent lists read as empty.
	const permissions = Array.isArray(session.permissions) ? session.permissions : [];
	const namespaces = Array.isArray(session.namespaces) ? session.namespaces : [];
	return (
		<section className="panel">
			<header>
				<h3 aria-level={2}>Your permissions</h3>
				<span className="muted">{permissions.length}</span>
			</header>
			{permissions.length ? (
				<ScrollArea label="Your permissions, scrollable" className="tw">
					<table aria-label="Your permissions">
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
											<div className="mono">{permission}</div>
											{info.known ? (
												<div className="muted">{info.label}</div>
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
				<p className="pb muted">No permissions are granted to this identity.</p>
			)}
			<div className="pb grid gap-3 border-t border-line">
				{namespaces.length ? (
					<div className="flex flex-wrap items-center gap-3">
						<b>Namespaces</b>
						<ul aria-label="Your namespaces" className="chips">
							{namespaces.map((namespace) => (
								<li key={namespace}>
									<Tag>{namespace}</Tag>
								</li>
							))}
						</ul>
					</div>
				) : (
					<p className="muted">No namespaces are granted to this identity.</p>
				)}
				<p role="note" className="muted">
					Effective application policy only. These are not actual database, storage or BI
					grants, and there is no approve permission in Antasena.
				</p>
			</div>
		</section>
	);
}
