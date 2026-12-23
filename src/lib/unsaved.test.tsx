import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { forgetUnsaved, mayLeave, useUnsavedGuard } from "./unsaved";

function Form({ dirty }: { dirty: boolean }) {
	useUnsavedGuard(dirty);
	return (
		<>
			<a href="/catalog">Catalog</a>
			<a href="/catalog" target="_blank" rel="noopener">
				New tab
			</a>
		</>
	);
}
const confirm = vi.fn<(message?: string) => boolean>();
vi.stubGlobal("confirm", confirm);
afterEach(() => {
	cleanup();
	forgetUnsaved();
	confirm.mockReset();
});

/** False when the click was stopped. */
const click = (name: string) => fireEvent.click(screen.getByRole("link", { name }));
const closing = () => {
	const event = new Event("beforeunload", { cancelable: true });
	window.dispatchEvent(event);
	return event.defaultPrevented;
};

it("asks nothing while there is nothing to lose", () => {
	render(<Form dirty={false} />);
	click("Catalog");
	expect(mayLeave()).toBe(true);
	expect(closing()).toBe(false);
	expect(confirm).not.toHaveBeenCalled();
});

it("stays on the page when the person says no, and keeps asking", () => {
	confirm.mockReturnValue(false);
	render(<Form dirty />);
	expect(click("Catalog")).toBe(false);
	expect(mayLeave()).toBe(false);
	expect(closing()).toBe(true);
});

it("asks once when the person agrees to leave", () => {
	confirm.mockReturnValue(true);
	render(<Form dirty />);
	click("Catalog");
	expect(closing()).toBe(false);
	expect(confirm).toHaveBeenCalledTimes(1);
});

it("does not ask for a new tab, which loses nothing, or after the form is gone", () => {
	const { unmount } = render(<Form dirty />);
	click("New tab");
	unmount();
	expect(mayLeave()).toBe(true);
	expect(confirm).not.toHaveBeenCalled();
});
