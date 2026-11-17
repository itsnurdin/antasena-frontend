import Link from "next/link";

export default function HomePage() {
	return (
		<div className="space-y-6">
			<h1 className="text-[28px]">Welcome to Antasena</h1>
			<p className="max-w-prose text-muted">
				Find datasets, understand their definitions and inspect job execution history.
			</p>
			<div className="grid gap-4 sm:grid-cols-2">
				{[
					[
						"/catalog",
						"Explore the catalog",
						"Search datasets and inspect columns, lineage and declared governance.",
					],
					[
						"/jobs",
						"Inspect jobs",
						"Read Morax job definitions and available Airflow history.",
					],
					[
						"/overview",
						"Workspace overview",
						"See counts from the catalog and job definitions available to your session.",
					],
					[
						"/guidelines",
						"Read the guidelines",
						"Understand local preview, missing metadata and request boundaries.",
					],
				].map(([href, title, description]) => (
					<Link
						key={href}
						href={href}
						className="rounded-lg border border-line bg-surface p-5 hover:border-accent"
					>
						<h2 className="text-lg text-accent">{title}</h2>
						<p className="mt-2 text-sm text-muted">{description}</p>
					</Link>
				))}
			</div>
		</div>
	);
}
