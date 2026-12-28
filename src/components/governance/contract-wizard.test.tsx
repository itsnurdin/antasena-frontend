import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
	contractChecks,
	NEW_CONTRACT,
	newVersion,
	protoText,
	releaseStages,
	repoChanges,
} from "@/lib/sample/governance-contract";
import { ContractWizard } from "./contract-wizard";

vi.mock("next/navigation", () => import("@/test/navigation"));

beforeEach(() => {
	vi.useFakeTimers();
});
afterEach(() => {
	cleanup();
	vi.useRealTimers();
	window.history.replaceState(null, "", "/");
});

const step = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });

it("walks through the five steps and only simulates the release", () => {
	const fetch = vi.spyOn(globalThis, "fetch");
	render(<ContractWizard />);
	expect(screen.getByText("simulation, sample data")).toBeTruthy();
	for (const heading of [
		"Fields of RobotAlertEvent",
		"proto/dci/robot_alerts/v1/robot_alerts.proto",
		"What the MR changes in the euis repo",
		"Release path",
	]) {
		step("Next").focus();
		fireEvent.click(step("Next"));
		expect(screen.getByRole("heading", { name: heading })).toBeTruthy();
		// The pressed button is gone, so the keyboard is at the new step.
		expect(document.activeElement?.getAttribute("aria-current")).toBe("step");
	}
	fireEvent.click(step("Open MR"));
	for (let tick = 0; tick < 5; tick++) act(() => vi.advanceTimersByTime(700));
	expect(screen.getByText("Waiting for operator tag and publish")).toBeTruthy();
	expect(screen.getByText(/no merge request was opened/)).toBeTruthy();
	// Review, tag and publish belong to people: none of them is shown as done.
	expect(screen.getAllByRole("img", { name: "Passed" })).toHaveLength(4);
	expect(fetch).not.toHaveBeenCalled();
	fetch.mockRestore();
});

it("closes the later steps while a check fails, and offers a new version instead", () => {
	render(<ContractWizard />);
	fireEvent.change(screen.getByLabelText("Domain"), { target: { value: "mail-alert" } });
	expect(screen.getByText(/already exists/)).toBeTruthy();
	expect(step("4 Repo changes").disabled).toBe(true);
	fireEvent.click(step("3 Preview & checks"));
	expect(step("Next").disabled).toBe(true);
	fireEvent.click(step("✓ Domain"));
	fireEvent.click(step("Propose a new version"));
	expect(screen.getByRole("heading", { level: 1, name: "New contract version" })).toBeTruthy();
	fireEvent.click(step("2 Fields"));
	expect(screen.getAllByText("locked")).toHaveLength(5);
});

it("opens a version from the address, only for the domain it knows", () => {
	window.history.replaceState(null, "", "/contracts/new?version=mail-alert");
	render(<ContractWizard />);
	expect(screen.getByRole("heading", { name: "New version of mail-alert" })).toBeTruthy();
	cleanup();
	window.history.replaceState(null, "", "/contracts/new?version=dvalin");
	render(<ContractWizard />);
	expect(screen.getByRole("heading", { level: 1, name: "New data contract" })).toBeTruthy();
});

it("writes the proto file and its rules", () => {
	expect(protoText(NEW_CONTRACT)).toContain("  string message = 3;  // pii");
	const bad = (draft: typeof NEW_CONTRACT) =>
		contractChecks(draft)
			.filter(([state]) => state === "bad")
			.map(([, title]) => title);
	expect(bad(NEW_CONTRACT)).toEqual([]);
	const [first, second] = NEW_CONTRACT.fields;
	expect(
		bad({
			...NEW_CONTRACT,
			domain: "Robot Alerts",
			message: "robot",
			fields: [first, { ...second, name: first.name }],
		}),
	).toEqual(["Domain name", "Message name (buf STANDARD)", "Field names unique"]);

	const version = newVersion("mail-alert");
	if (!version) throw new Error("mail-alert can get a new version");
	expect(bad(version)).toEqual(["New fields"]);
	const next = {
		...version,
		fields: [...version.fields, { ...first, key: 9, name: "site", locked: false }],
	};
	expect(bad(next)).toEqual([]);
	expect(protoText(next)).toContain("  string site = 6;  // new in v2");
	expect(repoChanges(next)).toHaveLength(1);
	expect(releaseStages(next)[6].label).toBe("Tag mail-alert-proto-v2 (operator GO)");
});
