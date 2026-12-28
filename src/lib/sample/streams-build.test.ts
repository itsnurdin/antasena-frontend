import { describe, expect, it } from "vitest";
import { SAMPLE_STREAMS } from "./streams";
import { NEW_STREAM, SINKS, streamConfig, streamHealth, verifyStream } from "./streams-build";

const state = (draft: Partial<typeof NEW_STREAM>, title: string) =>
	verifyStream({ ...NEW_STREAM, ...draft }).find((line) => line[1] === title)?.[0];

describe("verifyStream", () => {
	it("accepts the draft the form starts with, and warns about a shared topic", () => {
		expect(verifyStream(NEW_STREAM).filter(([found]) => found === "bad")).toEqual([]);
		expect(state({}, "Topic already consumed")).toBe("warn");
	});

	it("refuses a name, group or target of another stream", () => {
		const [taken] = SAMPLE_STREAMS;
		expect(state({ name: taken.id }, "Stream name is unique")).toBe("bad");
		expect(state({ group: taken.group }, "Consumer group is unique")).toBe("bad");
		expect(state({ target: taken.dest }, "Target not used by another stream")).toBe("bad");
	});

	it("refuses what is missing, not registered or not built", () => {
		expect(state({ topic: " " }, "Kafka topic")).toBe("bad");
		expect(state({ name: "" }, "Stream name is unique")).toBe("bad");
		expect(state({ schema: "cdc-dci-dbiot" }, "Data contract registered in euis")).toBe("bad");
		expect(state({ target: "db.mail" }, "Target table name")).toBe("bad");
		expect(state({ batch: "0" }, "Batch and flush")).toBe("bad");
		expect(state({ flush: "soon" }, "Batch and flush")).toBe("bad");
		expect(state({ sink: "telegram_dispatch" }, "Sink telegram_dispatch")).toBe("bad");
		expect(state({ sink: "seaweedfs_parquet" }, "S3 location")).toBe("bad");
	});
});

describe("streamConfig", () => {
	it("names the group after the stream unless one is given", () => {
		expect(streamConfig(NEW_STREAM)).toContain("consumer_group: focalor-mail-alert-copy");
		expect(streamConfig({ ...NEW_STREAM, group: "mine" })).toContain("consumer_group: mine");
	});

	it("names the target by the kind of sink", () => {
		const sink = "seaweedfs_parquet";
		expect(streamConfig({ ...NEW_STREAM, sink, target: SINKS[sink].target })).toContain(
			"path: s3://(bucket)/netops/bronze/",
		);
	});
});

it("reports no health for a stream that was never created", () => {
	const planned = SAMPLE_STREAMS.find((stream) => stream.state === "plan");
	if (!planned) throw new Error("no planned stream");
	expect(streamHealth(planned).map(([found]) => found)).not.toContain("ok");
});
