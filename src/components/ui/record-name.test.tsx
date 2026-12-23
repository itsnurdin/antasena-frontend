import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { PageTitle } from "./page-title";
import { RecordName } from "./record-name";

afterEach(cleanup);

it("sets the table name apart and keeps the full id as text", () => {
	const { container } = render(<RecordName id="billing_gold.detail_bill" />);
	expect(container.textContent).toBe("billing_gold.detail_bill");
	expect(container.querySelector(".font-semibold")?.textContent).toBe("detail_bill");
});

it.each(["plain", ".hidden", "trailing."])(
	"shows %s whole when there is no database part",
	(id) => {
		const { container } = render(<RecordName id={id} />);
		expect(container.querySelector(".font-semibold")?.textContent).toBe(id);
	},
);

it("announces a record page by its full id", () => {
	render(<PageTitle record title="billing_gold.detail_bill" />);
	expect(
		screen.getByRole("heading", { level: 1, name: "billing_gold.detail_bill" }),
	).toBeTruthy();
});
