import {
	Activity,
	BookOpen,
	BookOpenCheck,
	Boxes,
	Database,
	FileText,
	GitPullRequest,
	History,
	Home,
	KeyRound,
	LayoutGrid,
	ListChecks,
	Lock,
	type LucideIcon,
	Network,
	PlayCircle,
	Plus,
	Settings,
	Shield,
	Waves,
} from "lucide-react";

export interface NavItem {
	label: string;
	href: string;
	icon: LucideIcon;
	/** Pages that are designed in the mockup but not built yet stay visible and disabled. */
	ready: boolean;
}

export interface NavGroup {
	label: string;
	items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
	{
		label: "WORKSPACE",
		items: [
			{ label: "Home", href: "/home", icon: Home, ready: true },
			{ label: "Overview", href: "/overview", icon: LayoutGrid, ready: true },
		],
	},
	{
		label: "CATALOG",
		items: [
			{ label: "Data catalog", href: "/catalog", icon: Database, ready: true },
			{ label: "Ontology", href: "/ontology", icon: Network, ready: true },
			{ label: "Glossary", href: "/glossary", icon: BookOpen, ready: true },
			{ label: "Domains & products", href: "/products", icon: LayoutGrid, ready: true },
		],
	},
	{
		label: "BATCH",
		items: [
			{ label: "Jobs", href: "/jobs", icon: Boxes, ready: true },
			{ label: "Runs", href: "/runs", icon: PlayCircle, ready: true },
			{ label: "Create job", href: "/jobs/new", icon: Plus, ready: true },
			{ label: "Table definitions", href: "/tables", icon: FileText, ready: true },
			{ label: "Change requests", href: "/changes", icon: GitPullRequest, ready: true },
		],
	},
	{
		label: "STREAM",
		items: [
			{ label: "Streams", href: "/streams", icon: Waves, ready: false },
			{ label: "Create stream", href: "/streams/new", icon: Plus, ready: false },
		],
	},
	{
		label: "GOVERNANCE",
		items: [
			{ label: "Data contracts", href: "/contracts", icon: BookOpenCheck, ready: true },
			{ label: "Data quality", href: "/quality", icon: Activity, ready: true },
			{
				label: "Propose metadata change",
				href: "/metadata/change",
				icon: GitPullRequest,
				ready: true,
			},
			{ label: "Data privacy", href: "/privacy", icon: Lock, ready: true },
		],
	},
	{
		label: "ACCESS",
		items: [
			{ label: "Request access", href: "/access/request", icon: KeyRound, ready: true },
			{ label: "Roles & permissions", href: "/access/roles", icon: Shield, ready: true },
			{ label: "Audit log", href: "/access/audit", icon: History, ready: true },
		],
	},
	{
		label: "MORE",
		items: [
			{ label: "Guidelines", href: "/guidelines", icon: ListChecks, ready: true },
			{ label: "Settings", href: "/settings", icon: Settings, ready: true },
		],
	},
];

/**
 * The one navigation href that names the current page: the longest ready href equal to the
 * pathname or a parent of it on a whole path segment. `/jobs/new` is "Create job", not also
 * "Jobs"; `/catalogue` matches nothing rather than `/catalog`.
 */
export function currentHref(pathname: string, items: NavItem[]): string | undefined {
	let best: string | undefined;
	for (const { href, ready } of items) {
		if (!ready) continue;
		if (pathname !== href && !pathname.startsWith(`${href}/`)) continue;
		if (!best || href.length > best.length) best = href;
	}
	return best;
}
