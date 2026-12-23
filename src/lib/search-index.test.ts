import { expect, it } from "vitest";
import { rankItems, type SearchItem, searchSections } from "./search-index";

const item = (label: string, group: SearchItem["group"] = "Datasets", keywords = "") => ({
	key: `${group}:${label}`,
	group,
	label,
	detail: "",
	keywords,
	href: "/x",
});
const labels = (items: SearchItem[]) => items.map(({ label }) => label);

it("puts exact, leading and part-start matches before the middle of a word and keywords", () => {
	const items = [
		item("notes", "Datasets", "about the bill"),
		item("handbill_raw"),
		item("silver.bill_history"),
		item("bill_run_log"),
		item("bill"),
		item("unrelated"),
	];
	expect(labels(rankItems(items, "BILL"))).toEqual([
		"bill",
		"bill_run_log",
		"silver.bill_history",
		"handbill_raw",
		"notes",
	]);
});

it("needs every word, in any order", () => {
	const items = [item("facility_silver.pue_weekly"), item("facility_silver.wue_weekly")];
	expect(labels(rankItems(items, "weekly pue"))).toEqual(["facility_silver.pue_weekly"]);
	expect(rankItems(items, "pue missing")).toEqual([]);
	expect(rankItems(items, "  ")).toBe(items);
});

it("treats pattern characters as plain text", () => {
	expect(rankItems([item("a.b")], ".*")).toEqual([]);
});

it("groups by best match and counts what it leaves out", () => {
	const items = [item("x.jobs_a"), item("x.jobs_b"), item("x.jobs_c"), item("Jobs", "Pages")];
	const sections = searchSections(items, "jobs", 2);
	expect(sections.map(({ group, total }) => [group, total])).toEqual([
		["Pages", 1],
		["Datasets", 3],
	]);
	expect(sections[1].items).toHaveLength(2);
});
