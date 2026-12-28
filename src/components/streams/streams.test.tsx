// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CreateStream } from "./create-stream";
import { StreamsView } from "./streams-view";

const mocks = vi.hoisted(() => ({
	params: new URLSearchParams(),
	namespace: { current: "operations" as string | null, all: ["operations", "business"] },
	choose: vi.fn(),
	fetch: vi.fn(),
}));
vi.mock("next/navigation", () => ({
	useSearchParams: () => mocks.params,
	usePathname: () => "/streams",
}));
vi.mock("@/lib/namespace", () => ({
	useNamespace: () => ({ ...mocks.namespace, choose: mocks.choose }),
}));

const said: string[] = [];
const hear = (event: Event) => said.push(String((event as CustomEvent).detail));

beforeEach(() => {
	mocks.params = new URLSearchParams();
	mocks.namespace.current = "operations";
	said.length = 0;
	vi.stubGlobal("fetch", mocks.fetch);
	window.addEventListener("antasena:toast", hear);
});
afterEach(() => {
	cleanup();
	window.removeEventListener("antasena:toast", hear);
	// Example pages never ask the server for anything.
	expect(mocks.fetch).not.toHaveBeenCalled();
	vi.unstubAllGlobals();
	vi.clearAllMocks();
});

it("opens the first stream and marks the page as sample once", () => {
	render(<StreamsView />);
	expect(screen.getAllByText("Sample")).toHaveLength(1);
	expect(screen.getByRole("link", { name: "mail-alert" }).getAttribute("aria-current")).toBe(
		"page",
	);
	expect(screen.getByText("The only live focalor tenant.")).toBeTruthy();
});

it("opens the stream of the address and claims no health for one that does not exist yet", () => {
	mocks.params = new URLSearchParams("stream=sdcos-alarm-bronze");
	render(<StreamsView />);
	const record = screen.getByRole("region", { name: "sdcos-alarm-bronze" });
	expect(within(record).getByText("not created yet")).toBeTruthy();
	expect(within(record).queryByRole("img", { name: "Passed" })).toBeNull();
});

it("draws one record after another stream is opened", () => {
	const view = render(<StreamsView />);
	mocks.params = new URLSearchParams("stream=sdcos-alarm-bronze");
	view.rerender(<StreamsView />);
	expect(screen.getAllByRole("button", { name: "Health" })).toHaveLength(1);
	expect(screen.queryByRole("region", { name: "mail-alert" })).toBeNull();
});

it("shows the gateway and pipelines of the address", () => {
	mocks.params = new URLSearchParams("tab=flink");
	render(<StreamsView />);
	expect(screen.getByRole("tab", { name: /Flink pipelines/, selected: true })).toBeTruthy();
	expect(screen.getByText("OutOfSync")).toBeTruthy();
	cleanup();
	mocks.params = new URLSearchParams("tab=egeria");
	render(<StreamsView />);
	expect(screen.getByRole("table", { name: "Egeria data gateway" })).toBeTruthy();
});

it("offers another namespace when this one has no stream", () => {
	mocks.namespace.current = "business";
	render(<StreamsView />);
	expect(screen.queryByRole("tab")).toBeNull();
	fireEvent.click(screen.getByRole("button", { name: "View operations" }));
	expect(mocks.choose).toHaveBeenCalledWith("operations");
});

it("says that changing a stream changes nothing", () => {
	render(<StreamsView />);
	fireEvent.click(screen.getByRole("button", { name: "Change via MR" }));
	expect(said).toEqual(["Change via MR: sample only, nothing was changed"]);
});

it("offers a merge request only while the last check holds", () => {
	render(<CreateStream />);
	const open = () => screen.getByRole<HTMLButtonElement>("button", { name: "Open MR" });
	const verify = () => fireEvent.click(screen.getByRole("button", { name: "Verify" }));
	expect(open().disabled).toBe(true);
	verify();
	expect(open().disabled).toBe(false);
	fireEvent.change(screen.getByLabelText("Stream name"), { target: { value: "mail-alert" } });
	expect(open().disabled).toBe(true);
	verify();
	expect(open().disabled).toBe(true);
	expect(screen.getByText(/stream "mail-alert" already exists/)).toBeTruthy();
	fireEvent.change(screen.getByLabelText("Stream name"), { target: { value: "mail-2" } });
	verify();
	fireEvent.click(open());
	expect(said).toEqual(["Open MR: sample only, nothing was changed"]);
});

it("fills in a target that fits the chosen sink", () => {
	render(<CreateStream />);
	fireEvent.change(screen.getByLabelText("Target"), {
		target: { value: "seaweedfs_parquet" },
	});
	expect(screen.getByLabelText<HTMLInputElement>("S3 location").value).toBe(
		"s3://(bucket)/netops/bronze/",
	);
});
