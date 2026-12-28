import Link from "next/link";
import type { ReactNode } from "react";
import { Ico, type IconName } from "@/components/portal/ico";
import { SampleTag, Tag, type Tone } from "@/components/portal/tag";

/** The design styles buttons here; these lead somewhere, so they are links with the same look. */
const ROW_LINK = "or hover:rounded-lg hover:bg-(--surface2)";
export const LEGEND_LINK =
	"inline-flex items-center gap-[7px] rounded-sm py-[3px] text-[13px] hover:underline hover:underline-offset-3";

export interface CardContent {
	/** One line under the title. */
	sub: ReactNode;
	tone?: "ok" | "warn" | "bad";
	pill?: ReactNode;
	/** Everything in the card is example data. */
	sample?: boolean;
	body: ReactNode;
	foot?: ReactNode;
	/** The way in to the full page. */
	link?: { href: string; label: string };
}

export function OverviewCard({
	icon,
	title,
	open,
	onToggle,
	content,
}: {
	icon: IconName;
	title: string;
	open: boolean;
	onToggle: () => void;
	content: CardContent;
}) {
	const { sub, tone = "", pill, sample, body, foot, link } = content;
	return (
		<section className={`panel oc ${open ? "" : "shut"}`} aria-label={title}>
			<header>
				<span className={`tile ${tone}`}>
					<Ico name={icon} />
				</span>
				<div>
					<h3>{title}</h3>
					<p>{sub}</p>
				</div>
				{sample ? (
					<span className="mt-[3px]">
						<SampleTag />
					</span>
				) : null}
				{pill}
				<button
					type="button"
					className="ib"
					aria-expanded={open}
					aria-label={`${open ? "Collapse" : "Open"} ${title}`}
					onClick={onToggle}
				>
					<Ico name="chev" />
				</button>
			</header>
			{open ? (
				<div className="ox">
					<div className="ob">{body}</div>
					{link ? (
						<footer>
							<span>{foot}</span>
							<Link className="lk" href={link.href}>
								{link.label}
							</Link>
						</footer>
					) : null}
				</div>
			) : null}
		</section>
	);
}

export function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
	return <span className={`tag pill ${tone}`}>{children}</span>;
}

export function Empty({ icon, title, text }: { icon: IconName; title: string; text: string }) {
	return (
		<div className="oe">
			<span className="tile">
				<Ico name={icon} />
			</span>
			<b>{title}</b>
			<span>{text}</span>
		</div>
	);
}

export function RowLink({
	href,
	icon,
	title,
	text,
	tag,
}: {
	href: string;
	icon: IconName;
	title: string;
	text: ReactNode;
	tag: ReactNode;
}) {
	return (
		<Link href={href} className={ROW_LINK}>
			<span className="tile sm">
				<Ico name={icon} />
			</span>
			<span>
				<b>{title}</b>
				<small>{text}</small>
			</span>
			{tag}
		</Link>
	);
}

export function TagRow({
	row,
}: {
	row: { href: string; icon: IconName; title: string; text: string; tag: string; tone: Tone };
}) {
	return <RowLink {...row} tag={<Tag tone={row.tone}>{row.tag}</Tag>} />;
}

/** A result line without a tile: a coloured dot, a name and a count. */
export function CountRow({ href, name, count }: { href: string; name: string; count: string }) {
	return (
		<Link href={href} className={ROW_LINK}>
			<i className="odot warn" />
			<span>{name}</span>
			<span className="n">{count}</span>
		</Link>
	);
}

export const COLOURS = {
	bronze: "bg-(--b1)",
	silver: "bg-(--b2)",
	gold: "bg-(--b3)",
	untiered: "bg-(--b4)",
	ok: "bg-(--ok)",
	warn: "bg-(--warn)",
	idle: "bg-(--ctl)",
};
export type Share = [colour: keyof typeof COLOURS, name: string, count: number];

/** Parts of a whole as one bar. The numbers are in its name and in the legend below it. */
export function ShareBar({ label, parts }: { label: string; parts: Share[] }) {
	const shown = parts.filter(([, , count]) => count);
	return (
		<div
			className="sbar"
			role="img"
			aria-label={`${label}: ${shown.map(([, name, count]) => `${name} ${count}`).join(", ")}`}
		>
			{shown.map(([colour, name, count]) => (
				<i
					key={name}
					className={COLOURS[colour]}
					style={{ flex: count }}
					title={`${name}: ${count}`}
				/>
			))}
		</div>
	);
}
