import type { CheckLine } from "./governance";
import { SAMPLE_STREAMS } from "./streams";

/** Data contracts and consumer checks of the example streams. Not read from this platform. */

export type SampleStream = (typeof SAMPLE_STREAMS)[number];

const PREFIX = "kafka:";
/** A stream beside the real datasets. The colon keeps it apart from any `database.table`. */
export const streamId = (stream: SampleStream) => `${PREFIX}${stream.topic}`;

export const streamById = (id: string | undefined) =>
	SAMPLE_STREAMS.find((stream) => streamId(stream) === id);

export const streamsOf = (namespace: string | null): SampleStream[] =>
	SAMPLE_STREAMS.filter((stream) => !namespace || stream.ns === namespace);

const NO_SCHEMA = "(none yet)";

export function streamContract(stream: SampleStream) {
	return {
		schema: [
			["Format", "Protobuf (raw)"],
			["Registry", "euis"],
			["Data contract", `${stream.schema} ${stream.ver}`],
			["Consumer group", stream.group],
		],
		owner: [
			["Owner", "platform"],
			["Producer", stream.src],
			["Consumer", "focalor"],
		],
		sla: [
			["Delivery", "lag under 1 minute (proposed)"],
			["Retention", "set by the sink table or bucket"],
		],
		rules: [
			"Message decodes with the registered descriptor",
			"No breaking change against the last domain tag (buf breaking)",
			"Poison pills go to dead letter, never block the stream",
		],
		privacy: [
			["Classification", "follows the descriptor fields"],
			["Handling", "masked before the sink"],
		],
		source: "euis (Protobuf) and focalor config",
	} satisfies Record<string, string | string[] | [string, string][]>;
}

export function streamChecks(stream: SampleStream): CheckLine[] {
	const live = stream.state === "ok";
	const noSchema = stream.schema === NO_SCHEMA;
	const lag: number | null = stream.lag;
	return [
		[
			live ? "ok" : "idle",
			"Consumer running",
			live ? `${stream.restarts} restarts` : "not onboarded",
		],
		[
			lag === 0 ? "ok" : lag === null ? "idle" : "warn",
			"Consumer lag",
			lag === null ? "-" : `${lag} messages`,
		],
		[
			noSchema ? "warn" : "ok",
			"Data contract match",
			noSchema ? "no contract selected" : `${stream.schema} ${stream.ver}`,
		],
		[live ? "ok" : "idle", "Dead letter", live ? "isolated, none pending" : "-"],
	];
}
