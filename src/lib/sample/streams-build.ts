import type { CheckLine } from "./governance";
import type { SampleStream } from "./governance-streams";
import { SAMPLE_SCHEMAS, SAMPLE_STREAMS } from "./streams";

/**
 * The stream form of the shared design: an example configuration and its first checks, worked out in
 * the browser against the example streams and schemas. Nothing is read from Kafka, euis or focalor.
 */

export type Sink = "clickhouse" | "seaweedfs_parquet" | "telegram_dispatch";

export interface StreamDraft {
	name: string;
	topic: string;
	/** Empty uses `focalor-<name>`. */
	group: string;
	schema: string;
	version: string;
	sink: Sink;
	target: string;
	batch: string;
	flush: string;
	retry: string;
	deadLetter: boolean;
}

export const NEW_STREAM: StreamDraft = {
	name: "mail-alert-copy",
	topic: "robot-mail-alert",
	group: "",
	schema: "mail-alert",
	version: "v1",
	sink: "clickhouse",
	target: "netops_bronze.detail_mail_alert",
	batch: "1000",
	flush: "5",
	retry: "3",
	deadLetter: true,
};

export const SINKS: Record<
	Sink,
	{
		label: string;
		field: string;
		key: string /** Filled in when it is chosen. */;
		target: string;
	}
> = {
	clickhouse: {
		label: "ClickHouse (live)",
		field: "Target table",
		key: "table",
		target: NEW_STREAM.target,
	},
	seaweedfs_parquet: {
		label: "SeaweedFS Parquet (built, not used yet)",
		field: "S3 location",
		key: "path",
		target: "s3://(bucket)/netops/bronze/",
	},
	telegram_dispatch: {
		label: "Telegram (not built yet)",
		field: "Target chat",
		key: "chat",
		target: "(chat id)",
	},
};

const groupOf = (draft: StreamDraft) => draft.group.trim() || `focalor-${draft.name}`;

export function streamConfig(draft: StreamDraft): string {
	return `# sample shape; the real format follows repo new-focalor-deployment (not verified yet)
stream: ${draft.name}
source:
  kafka:
    topic: ${draft.topic}
    consumer_group: ${groupOf(draft)}
  decode:
    protobuf:
      registry: euis
      domain: ${draft.schema}
      version: ${draft.version}
sink:
  type: ${draft.sink}
  ${SINKS[draft.sink].key}: ${draft.target}
  batch_size: ${draft.batch}
  flush_interval_seconds: ${draft.flush}
reliability:
  retry_max: ${draft.retry}
  poison_pill_isolation: true
  dead_letter: ${draft.deadLetter}`;
}

function targetChecks({ sink, target }: StreamDraft): CheckLine[] {
	if (sink === "telegram_dispatch")
		return [["bad", "Sink telegram_dispatch", "designed but not built yet in focalor"]];
	if (sink === "seaweedfs_parquet") {
		const valid = target.startsWith("s3://");
		return [[valid ? "ok" : "bad", "S3 location", valid ? target : "use s3://bucket/prefix"]];
	}
	const valid = /^(detail_|dimension_|summary_|federated_)/.test(target.split(".")[1] ?? "");
	return [
		[
			valid ? "ok" : "bad",
			"Target table name",
			valid ? target : "prefix must be detail_, dimension_, summary_, federated_",
		],
		[
			"warn",
			"Target table exists",
			"tables are created in Table definitions (morax). Checked during review",
		],
	];
}

export function verifyStream(draft: StreamDraft): CheckLine[] {
	const group = groupOf(draft);
	const schema = SAMPLE_SCHEMAS.find((item) => item.domain === draft.schema);
	const registered = schema?.reg === "registered";
	const sameName = SAMPLE_STREAMS.some((stream) => stream.id === draft.name);
	const sameGroup = SAMPLE_STREAMS.find((stream) => stream.group === group);
	const sameTarget = SAMPLE_STREAMS.find((stream) => stream.dest === draft.target);
	const onTopic = SAMPLE_STREAMS.filter((stream) => stream.topic === draft.topic);
	const positive = Number(draft.batch) > 0 && Number(draft.flush) > 0;
	const lines: CheckLine[] = [
		[draft.topic.trim() ? "ok" : "bad", "Kafka topic", draft.topic.trim() || "required"],
		[
			sameName || !draft.name.trim() ? "bad" : "ok",
			"Stream name is unique",
			!draft.name.trim()
				? "required"
				: sameName
					? `stream "${draft.name}" already exists. Change it in Streams, do not create a new one`
					: "not used yet",
		],
		[
			sameGroup ? "bad" : "ok",
			"Consumer group is unique",
			sameGroup
				? `group "${group}" is already used by ${sameGroup.id}. The same group would share partitions and take messages from that stream`
				: `${group} is new`,
		],
		[
			sameTarget ? "bad" : "ok",
			"Target not used by another stream",
			sameTarget
				? `${draft.target} is already written by ${sameTarget.id}. Two writers to one target cause duplicates and an undefined order`
				: "no other writer",
		],
	];
	if (onTopic.length && !sameName)
		lines.push([
			"warn",
			"Topic already consumed",
			`this topic already has ${onTopic.length} ${onTopic.length === 1 ? "stream" : "streams"} (${onTopic.map((stream) => stream.id).join(", ")}). A different consumer group and target are allowed (fan-out)`,
		]);
	lines.push(
		[
			registered ? "ok" : "bad",
			"Data contract registered in euis",
			!schema
				? "domain does not exist"
				: registered
					? `${schema.domain} (${schema.tag})`
					: `not registered (${schema.reg}). Create or finish it first in Data contracts`,
		],
		[
			schema?.breaking.startsWith("ok") ? "ok" : "warn",
			"Data contract change check (buf breaking)",
			schema?.breaking ?? "-",
		],
		...targetChecks(draft),
		[positive ? "ok" : "bad", "Batch and flush", "batch size and interval must be positive"],
		[
			draft.deadLetter ? "ok" : "warn",
			"Dead letter",
			draft.deadLetter
				? "poison messages are isolated, nothing is blocked"
				: "messages that fail for good are lost from the main path",
		],
		["ok", "Message format", "Raw Protobuf (D-WIRE), data contract from euis"],
	);
	return lines;
}

export function streamHealth(stream: SampleStream): CheckLine[] {
	const planned = stream.state === "plan";
	const noSchema = stream.schema === "(none yet)";
	return [
		[
			planned ? "idle" : "ok",
			"focalor consumer",
			planned ? "not created yet" : `running, ${stream.restarts} restarts`,
		],
		[
			stream.lag === null ? "idle" : stream.lag === 0 ? "ok" : "warn",
			"Consumer lag",
			stream.lag === null ? "-" : `${stream.lag} messages on ${stream.parts} partitions`,
		],
		[
			noSchema ? "warn" : "ok",
			"Data contract",
			noSchema
				? "not selected yet"
				: `${stream.schema} ${stream.ver}, matches the descriptor`,
		],
		[
			planned ? "idle" : "ok",
			"Write to target",
			planned ? "-" : `last ${stream.last} · ${stream.rate}`,
		],
	];
}
