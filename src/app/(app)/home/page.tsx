import {
	ArrowRight,
	BookOpen,
	Database,
	LayoutDashboard,
	type LucideIcon,
	Workflow,
} from "lucide-react";
import Link from "next/link";

const DESTINATIONS: {
	href: string;
	title: string;
	description: string;
	icon: LucideIcon;
	wide: boolean;
}[] = [
	{
		href: "/catalog",
		title: "Explore the catalog",
		description: "Search datasets and inspect columns, lineage and declared governance.",
		icon: Database,
		wide: true,
	},
	{
		href: "/jobs",
		title: "Inspect jobs",
		description: "Read Morax job definitions and available Airflow history.",
		icon: Workflow,
		wide: false,
	},
	{
		href: "/overview",
		title: "Workspace overview",
		description: "See counts from the catalog and job definitions available to your session.",
		icon: LayoutDashboard,
		wide: false,
	},
	{
		href: "/guidelines",
		title: "Read the guidelines",
		description: "Understand local preview, missing metadata and request boundaries.",
		icon: BookOpen,
		wide: true,
	},
];

export default function HomePage() {
	return (
		<div className="space-y-6">
			<header className="space-y-2 rounded-xl border border-hl/40 bg-hero p-8 text-hero-ink shadow-sm">
				<p className="font-mono text-[11.5px] uppercase tracking-[0.1em] opacity-80">
					Home
				</p>
				<h1 className="text-[32px] text-hero-ink">Welcome to Antasena</h1>
				<p className="max-w-prose text-[15px] opacity-90">
					Find datasets, understand their definitions and inspect job execution history.
				</p>
			</header>
			<div className="grid gap-5 lg:grid-cols-3">
				{DESTINATIONS.map(({ href, title, description, icon: Icon, wide }) => (
					<Link
						key={href}
						href={href}
						className={`group flex min-h-40 flex-col justify-between gap-6 rounded-xl border border-line bg-surface p-6 shadow-sm transition motion-safe:hover:-translate-y-0.5 hover:border-accent ${
							wide ? "lg:col-span-2" : ""
						}`}
					>
						<span className="grid size-11 place-items-center rounded-lg bg-accent-soft text-accent">
							<Icon size={22} aria-hidden="true" />
						</span>
						<span className="space-y-1.5">
							<h2 className="text-xl text-accent">{title}</h2>
							<p className="text-sm text-muted">{description}</p>
						</span>
						<span className="inline-flex items-center gap-1.5 text-sm font-medium text-accent">
							Open
							<ArrowRight
								size={16}
								aria-hidden="true"
								className="transition motion-safe:group-hover:translate-x-0.5"
							/>
						</span>
					</Link>
				))}
			</div>
		</div>
	);
}
