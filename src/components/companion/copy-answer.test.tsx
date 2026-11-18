import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { AssistantSource } from "@/lib/assistant-api";
import { answerWithSources } from "@/lib/citations";
import { CopyAnswer } from "./copy-answer";

const sources: AssistantSource[] = [
	{ n: 1, kind: "knowledge", key: "a#b", title: "Changes: how access is decided", link: null },
	{
		n: 2,
		kind: "dataset",
		key: "d#c",
		title: "ops.table: contract",
		link: "/catalog?table=ops.table",
	},
	{ n: 3, kind: "glossary", key: "g#x", title: "Never cited", link: null },
];

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

it("appends only the sources the answer actually cites, in order, with same-origin links", () => {
	const text = answerWithSources(
		"Access is decided in RBAC [1]. See the contract [2] and [9].",
		sources,
	);
	expect(text).toBe(
		[
			"Access is decided in RBAC [1]. See the contract [2] and [9].",
			"",
			"Sources:",
			"[1] Changes: how access is decided",
			"[2] ops.table: contract (/catalog?table=ops.table)",
		].join("\n"),
	);
	expect(text).not.toContain("Never cited");
});

it("returns the answer unchanged when it cites nothing", () => {
	expect(answerWithSources("No sources here.", sources)).toBe("No sources here.");
	expect(answerWithSources("Plain", undefined)).toBe("Plain");
});

it("copies to the clipboard and says so", async () => {
	const writeText = vi.fn().mockResolvedValue(undefined);
	vi.stubGlobal("navigator", { clipboard: { writeText } });
	render(<CopyAnswer answer="Yes [1]." sources={sources} />);
	fireEvent.click(screen.getByRole("button", { name: "Copy answer with sources" }));
	await screen.findByText("Copied");
	expect(writeText).toHaveBeenCalledWith(
		"Yes [1].\n\nSources:\n[1] Changes: how access is decided",
	);
});

it("says plainly when the clipboard is unavailable", async () => {
	vi.stubGlobal("navigator", {
		clipboard: { writeText: vi.fn().mockRejectedValue(new Error("no")) },
	});
	render(<CopyAnswer answer="Yes." sources={[]} />);
	fireEvent.click(screen.getByRole("button", { name: "Copy answer with sources" }));
	await waitFor(() => expect(screen.getByText("Could not copy")).toBeTruthy());
});
