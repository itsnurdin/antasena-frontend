import { expect, it } from "vitest";
import { nextSort, parseSort, sortRows } from "./sort";

const columns = {
	id: (row: { id: string; rows: number | null }) => row.id,
	rows: (row: { id: string; rows: number | null }) => row.rows,
};
const rows = [
	{ id: "t10", rows: null },
	{ id: "t2", rows: 5 },
	{ id: "T1", rows: 40 },
];
const ids = (list: typeof rows) => list.map((row) => row.id);

it("reads the address value and ignores a column that is not offered", () => {
	expect(parseSort("rows", columns)).toEqual({ key: "rows", descending: false });
	expect(parseSort("-rows", columns)).toEqual({ key: "rows", descending: true });
	expect(parseSort("", columns)).toBeNull();
	expect(parseSort("-", columns)).toBeNull();
	expect(parseSort("toString", columns)).toBeNull();
});

it("cycles ascending, descending, then the given order", () => {
	expect(nextSort(null, "id")).toBe("id");
	expect(nextSort({ key: "id", descending: false }, "id")).toBe("-id");
	expect(nextSort({ key: "id", descending: true }, "id")).toBe("");
	expect(nextSort({ key: "id", descending: true }, "rows")).toBe("rows");
});

it("sorts numbers in text by value and keeps missing values last both ways", () => {
	expect(ids(sortRows(rows, { key: "id", descending: false }, columns))).toEqual([
		"T1",
		"t2",
		"t10",
	]);
	expect(ids(sortRows(rows, { key: "rows", descending: false }, columns))).toEqual([
		"t2",
		"T1",
		"t10",
	]);
	expect(ids(sortRows(rows, { key: "rows", descending: true }, columns))).toEqual([
		"T1",
		"t2",
		"t10",
	]);
	expect(sortRows(rows, null, columns)).toBe(rows);
	expect(ids(rows)).toEqual(["t10", "t2", "T1"]);
});
