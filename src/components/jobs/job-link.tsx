import Link from "next/link";
import { Breakable } from "@/components/ui/breakable";

export function JobLink({ id, className = "" }: { id: string; className?: string }) {
	return (
		<Link
			href={`/jobs/${encodeURIComponent(id)}`}
			aria-label={id}
			className={`link break-words ${className}`}
		>
			<Breakable text={id} />
		</Link>
	);
}
