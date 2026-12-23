import { Breakable } from "./breakable";

/**
 * A dataset or job id with the part people look for in front: `database.` steps back and the name
 * is strong. The text stays the full id, so it copies and reads as one.
 */
export function RecordName({ id }: { id: string }) {
	const dot = id.indexOf(".");
	if (dot < 1 || dot === id.length - 1)
		return (
			<span className="font-semibold">
				<Breakable text={id} />
			</span>
		);
	return (
		<>
			<span className="font-normal text-muted">
				<Breakable text={id.slice(0, dot + 1)} />
			</span>
			<span className="font-semibold">
				<Breakable text={id.slice(dot + 1)} />
			</span>
		</>
	);
}
