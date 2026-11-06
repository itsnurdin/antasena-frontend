export type MetadataState =
	| "available"
	| "not_configured"
	| "unavailable"
	| "invalid"
	| "unauthorized"
	| "partial";
export interface MetadataStatus {
	review_status?: "draft" | "unverified";
	status: MetadataState;
	source: string;
	message: string | null;
	diagnostics: { path: string; message: string }[];
}
export interface Representation {
	table_id: string;
	kind: string | null;
	grain: string | null;
	canonical: boolean;
}
export interface OntologyEntity {
	review_status?: "draft" | "unverified";
	id: string;
	name: string;
	domain: string;
	kind: string | null;
	description: string | null;
	canonical_table: string | null;
	key: string[];
	grain: string | null;
	state: "declared" | "unresolved";
	representations: Representation[];
}
export interface OntologyRelationship {
	id: string;
	domain: string;
	name: string;
	source_table: string | null;
	target_table: string | null;
	source_entity: string | null;
	target_entity: string | null;
	cardinality: string | null;
	join: { source: string | null; target: string | null }[];
	enforced_by: string | null;
	state: "declared" | "unresolved";
	message: string | null;
}
export interface OntologyDomain {
	id: string;
	description: string | null;
	owner: string | null;
	steward: string | null;
	source_path: string;
}
export interface DataProduct {
	id: string;
	name: string;
	domain: string;
	description: string | null;
	owner: string | null;
	steward: string | null;
	tables: string[];
	consumers: string[];
}
export interface GlossaryTerm {
	id: string;
	name: string;
	definition: string;
	domain: string | null;
	owner: string | null;
	entity: string | null;
	entity_id?: string | null;
	unit: string | null;
	formula: string | null;
	synonyms: string[];
	related: string[];
	tables: string[];
}
export interface OntologyResponse extends MetadataStatus {
	domains: OntologyDomain[];
	entities: OntologyEntity[];
	relationships: OntologyRelationship[];
	products: DataProduct[];
}
export interface GlossaryResponse extends MetadataStatus {
	terms: GlossaryTerm[];
}
export interface DatasetMetadata extends MetadataStatus {
	table_id: string;
	related_entities: OntologyEntity[];
	domain: string | null;
	steward: string | null;
	entities: OntologyEntity[];
	relationships: OntologyRelationship[];
	products: DataProduct[];
	glossary_terms: GlossaryTerm[];
	contract: {
		version: string;
		status: string | null;
		sla: Record<string, unknown>;
		quality: Record<string, unknown>;
		guarantees: unknown[];
		consumers: unknown[];
	} | null;
	quality: { status: string; message: string };
	usage: { status: string; message: string };
	access: { status: string; message: string };
}
export const datasetHref = (id: string) => `/catalog?table=${encodeURIComponent(id)}`;
export const entityHref = (entity: Pick<OntologyEntity, "domain" | "id">) =>
	`/ontology?domain=${encodeURIComponent(entity.domain)}&entity=${encodeURIComponent(entity.id)}`;

export const productAnchor = (id: string) => `product-${id}`;
export const productHref = (id: string) => `/products#${encodeURIComponent(productAnchor(id))}`;

export const glossaryHref = (id: string) => `/glossary?term=${encodeURIComponent(id)}`;
