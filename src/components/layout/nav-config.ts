import type { IconName } from "@/components/portal/ico";

/**
 * What a page shows: `live` reads this platform, `mixed` has live data beside parts marked Sample,
 * `sample` is an example page with nothing behind it yet, `text` is written guidance.
 */
export type PageData = "live" | "mixed" | "sample" | "text";

export interface NavItem {
	label: string;
	href: string;
	icon: IconName;
	/** The roadmap phase the page belongs to. */
	phase?: string;
	data: PageData;
	/** False for a page of its own parts: the menu does not list its headings. */
	outline?: false;
	/** Listed under "Quick actions" instead of between the pages. */
	quick?: boolean;
	/** Reached from another page or the search, not from the menu. */
	unlisted?: boolean;
}

export interface NavGroup {
	id: string;
	label: string;
	icon: IconName;
	items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
	{
		id: "work",
		label: "Workspace",
		icon: "summary",
		items: [
			{ label: "Home", href: "/home", icon: "home", data: "mixed" },
			{ label: "Overview", href: "/overview", icon: "summary", data: "mixed" },
		],
	},
	{
		id: "cat",
		label: "Catalog",
		icon: "catalog",
		items: [
			{
				label: "Data catalog",
				href: "/catalog",
				icon: "catalog",
				phase: "P1",
				data: "mixed",
			},
			{
				label: "Ontology",
				href: "/ontology",
				icon: "ontology",
				phase: "P3",
				data: "live",
				outline: false,
			},
			{ label: "Glossary", href: "/glossary", icon: "glossary", phase: "P3", data: "mixed" },
			{
				label: "Domains & products",
				href: "/products",
				icon: "products",
				phase: "P3",
				data: "live",
				outline: false,
			},
		],
	},
	{
		id: "batch",
		label: "Batch",
		icon: "jobs",
		items: [
			{ label: "Jobs", href: "/jobs", icon: "jobs", phase: "P1", data: "mixed" },
			{ label: "Runs", href: "/runs", icon: "runs", phase: "P1", data: "mixed" },
			{
				label: "Table definitions",
				href: "/tables",
				icon: "resources",
				phase: "P5",
				data: "mixed",
			},
			{
				label: "Change requests",
				href: "/changes",
				icon: "reviews",
				phase: "P5",
				data: "mixed",
			},
			{
				label: "Propose metadata change",
				href: "/metadata/change",
				icon: "reviews",
				data: "live",
				unlisted: true,
			},
			{
				label: "Create job",
				href: "/jobs/new",
				icon: "build",
				phase: "P5",
				data: "mixed",
				quick: true,
			},
		],
	},
	{
		id: "stream",
		label: "Stream",
		icon: "streams",
		items: [
			{ label: "Streams", href: "/streams", icon: "streams", phase: "P8", data: "sample" },
			{
				label: "Create stream",
				href: "/streams/new",
				icon: "build",
				phase: "P8",
				data: "sample",
				quick: true,
			},
		],
	},
	{
		id: "gov",
		label: "Governance",
		icon: "contracts",
		items: [
			{
				label: "Data contracts",
				href: "/contracts",
				icon: "contracts",
				phase: "P5",
				data: "mixed",
			},
			{
				label: "Data quality",
				href: "/quality",
				icon: "quality",
				phase: "P1",
				data: "mixed",
			},
			{ label: "Data privacy", href: "/privacy", icon: "pii", phase: "P7", data: "mixed" },
			{
				label: "New data contract",
				href: "/contracts/new",
				icon: "build",
				data: "sample",
				quick: true,
			},
		],
	},
	{
		id: "access",
		label: "Access",
		icon: "acc_req",
		items: [
			{
				label: "Request access",
				href: "/access/request",
				icon: "acc_req",
				phase: "P7",
				data: "mixed",
			},
			{
				label: "Roles & permissions",
				href: "/access/roles",
				icon: "acc_roles",
				phase: "P0",
				data: "mixed",
			},
			{
				label: "Audit log",
				href: "/access/audit",
				icon: "audit",
				phase: "P0",
				data: "mixed",
			},
		],
	},
	{
		id: "more",
		label: "More",
		icon: "roadmap",
		items: [
			{ label: "Guidelines", href: "/guidelines", icon: "guide", phase: "P1", data: "text" },
			{ label: "Settings", href: "/settings", icon: "settings", phase: "P0", data: "mixed" },
			{ label: "Roadmap", href: "/roadmap", icon: "roadmap", data: "sample" },
			{ label: "Coverage", href: "/coverage", icon: "coverage", data: "sample" },
		],
	},
];

export const NAV_ITEMS = NAV_GROUPS.flatMap((group) => group.items);

/**
 * The one navigation href that names the current page: the longest href equal to the pathname or
 * a parent of it on a whole path segment. `/jobs/new` is "Create job", not also "Jobs";
 * `/catalogue` matches nothing rather than `/catalog`.
 */
export function currentHref(
	pathname: string,
	items: readonly Pick<NavItem, "href">[],
): string | undefined {
	let best: string | undefined;
	for (const { href } of items) {
		if (pathname !== href && !pathname.startsWith(`${href}/`)) continue;
		if (!best || href.length > best.length) best = href;
	}
	return best;
}
