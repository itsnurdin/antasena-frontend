import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { ScrollArea } from "./scroll-area";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

it("is a named tab stop only while its content does not fit", () => {
	const { unmount } = render(<ScrollArea label="View query">short</ScrollArea>);
	expect(screen.queryByRole("region")).toBeNull();
	unmount();

	vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(900);
	vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(300);
	render(
		<ScrollArea as="pre" label="View query">
			long
		</ScrollArea>,
	);
	const region = screen.getByRole("region", { name: "View query" });
	expect(region.tagName).toBe("PRE");
	expect(region.tabIndex).toBe(0);
});
