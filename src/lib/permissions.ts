export interface PermissionInfo {
	label: string;
	meaning: string;
}

/**
 * What each application permission lets you do, in words. Mirrors the backend vocabulary
 * (antasena-backend src/core/permissions.py ACTIONS, docs/IDENTITY.md). There is no review or
 * approve permission anywhere: the three *:submit permissions only save RECORDS.
 */
export const PERMISSIONS: Record<string, PermissionInfo> = {
	"metadata:read": {
		label: "Read metadata",
		meaning:
			"Read the catalog, ontology, glossary, table definitions, contracts and privacy declarations. Open across namespaces; ClickHouse metadata for Lil Nurdin also needs this in the dataset's own namespace.",
	},
	"jobs:read": {
		label: "Read jobs (per namespace)",
		meaning: "Read jobs, their declared quality rules and run history in your namespaces only.",
	},
	"jobs:read:all": {
		label: "Read all jobs",
		meaning: "Read jobs and run history in every namespace.",
	},
	"job:submit": {
		label: "Record a job request",
		meaning:
			"Save a job request as a record. A record is not applied; a job change is a reviewed merge request in Morax.",
	},
	"access:submit": {
		label: "Record an access request",
		meaning:
			"Save an access request as a record. Access decisions are made in the RBAC repository, not here.",
	},
	"metadata:submit": {
		label: "Record a metadata change",
		meaning:
			"Save a metadata change request as a record. It is not applied; the change is a reviewed Morax merge request.",
	},
	"audit:read": {
		label: "Read request audit",
		meaning: "Read the request records and audit trail of your namespaces, not only your own.",
	},
};

export function describePermission(permission: string): {
	known: boolean;
	label: string;
	meaning: string;
} {
	const info = PERMISSIONS[permission];
	return info
		? { known: true, ...info }
		: {
				known: false,
				label: permission,
				meaning: "Not documented in this version of Antasena.",
			};
}
