import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { RecordTags } from "./badges";

afterEach(cleanup);

const table = { tier: "silver", federated: false, has_pii: false, example: false };

it("labels a live-only table as not declared in Morax and explains why on hover", () => {
	render(<RecordTags table={{ ...table, declared: false }} />);
	const tag = screen.getByText("not in Morax");
	expect(tag.closest("[title]")?.getAttribute("title")).toMatch(/not declared in Morax/);
});

it("says that a tier is missing, and nothing about flags that are unknown", () => {
	const { container } = render(
		<RecordTags table={{ tier: "", federated: null, has_pii: null, example: null }} />,
	);
	expect(container.textContent).toBe("no tier");
});
