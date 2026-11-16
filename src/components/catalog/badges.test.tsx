import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { UndeclaredTag } from "./badges";

afterEach(cleanup);

it("labels a live-only table as not declared in Morax and explains why on hover", () => {
	render(<UndeclaredTag />);
	const tag = screen.getByText("not in Morax");
	expect(tag.closest("[title]")?.getAttribute("title")).toMatch(/not declared in Morax/);
});
