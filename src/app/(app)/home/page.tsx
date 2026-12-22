import { ArrowRight, BookOpen, FolderTree, type LucideIcon, Network } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { WorkspaceOverview } from "@/components/workspace/workspace-overview";

export const metadata: Metadata = { title: "Home" };

const SHORTCUTS: { href: string; title: string; description: string; icon: LucideIcon }[] = [
	{
		href: "/ontology",
		title: "Browse the ontology",
		description: "Business entities, canonical keys and declared relationships.",
		icon: Network,
	},
	{
		href: "/products",
		title: "Domains & products",
		description: "Who owns each domain and which datasets form a data product.",
		icon: FolderTree,
	},
	{
		href: "/guidelines",
		title: "Read the guidelines",
		description: "Understand local preview, missing metadata and request boundaries.",
		icon: BookOpen,
	},
];

export default function HomePage() {
	return (
		<div className="space-y-6">
			<WorkspaceOverview />
			<section aria-label="Shortcuts" className="grid gap-5 md:grid-cols-3">
				{SHORTCUTS.map(({ href, title, description, icon: Icon }) => (
					<Link
						key={href}
						href={href}
						className="group flex flex-col gap-4 rounded-lg border border-line bg-surface p-5 shadow-sm transition motion-safe:hover:-translate-y-0.5 hover:border-accent"
					>
						<span className="grid size-10 place-items-center rounded-md bg-accent-soft text-accent">
							<Icon size={20} aria-hidden="true" />
						</span>
						<span className="space-y-1">
							<h2 className="text-lg text-accent">{title}</h2>
							<p className="text-sm text-muted">{description}</p>
						</span>
						<span className="mt-auto inline-flex items-center gap-1.5 text-sm font-medium text-accent">
							Open
							<ArrowRight
								size={16}
								aria-hidden="true"
								className="transition motion-safe:group-hover:translate-x-0.5"
							/>
						</span>
					</Link>
				))}
			</section>
		</div>
	);
}
