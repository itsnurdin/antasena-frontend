/** Proposed glossary terms. Example data from the shared design: the API has no proposals. */

export interface SampleProposal {
	id: string;
	name: string;
	definition: string;
	namespace: string;
	domain: string;
	owner: string;
	/** The entity of the ontology it belongs to, by its name inside `domain`. */
	entity: string;
	unit: string | null;
	synonyms: string[];
	related: string[];
	columns: string[];
	proposedBy: string;
	reviewer: string;
	status: string;
	accepted: boolean;
}

export const SAMPLE_PROPOSALS: SampleProposal[] = [
	{
		id: "sla_smarthands",
		name: "SLA smarthands",
		definition: "Time limit to resolve a smarthands ticket, from creation to completion.",
		namespace: "operations",
		domain: "netops",
		owner: "netops-team",
		entity: "Ticket",
		unit: "hours",
		synonyms: [],
		related: ["ticket"],
		columns: [],
		proposedBy: "rina.a",
		reviewer: "senior-de (netops steward)",
		status: "In review",
		accepted: false,
	},
	{
		id: "data_hall",
		name: "Data hall",
		definition: "A server room inside a site building, with its own IT load.",
		namespace: "operations",
		domain: "facility",
		owner: "facility-team",
		entity: "Site",
		unit: null,
		synonyms: ["DH"],
		related: ["site", "pue"],
		columns: ["lakehouse.federated_utilization_pue_all_platform.Data Hall"],
		proposedBy: "budi.s",
		reviewer: "senior-de (facility steward)",
		status: "Approved, MR !221 to morax opened",
		accepted: true,
	},
];

/** The domains of the example form, for when the ontology lists none. */
export const SAMPLE_DOMAINS = ["netops", "alarm", "proactive", "facility"];
