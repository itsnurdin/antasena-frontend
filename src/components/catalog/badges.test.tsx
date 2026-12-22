import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { TierTag, UndeclaredTag } from "./badges";

afterEach(cleanup);

it("labels a live-only table as not declared in Morax and explains why on hover", () => {
	render(<UndeclaredTag />);
	const tag = screen.getByText("not in Morax");
	expect(tag.closest("[title]")?.getAttribute("title")).toMatch(/not declared in Morax/);
});

it("shows a tier as its word beside a coloured dot, with a neutral dot for an unknown tier", () => {
	const { container } = render(
		<>
			<TierTag tier="gold" />
			<TierTag tier="platinum" />
			<TierTag tier="" />
		</>,
	);
	expect(screen.getByText("gold")).toBeTruthy();
	expect(screen.getByText("platinum")).toBeTruthy();
	const dots = [...container.querySelectorAll("[data-tier-dot]")];
	expect(dots.map((dot) => dot.getAttribute("aria-hidden"))).toEqual(["true", "true"]);
	expect(dots[0].className).toContain("bg-tier-gold");
	expect(dots[1].className).toContain("bg-muted");
});
