import { expect, it } from "vitest";
import { CLEAR_FILTERS, catalogHref, hasActiveFilters, readCatalogFilters } from "./catalog-url";

it("reads every catalog filter from the URL", () => {
	const params = new URLSearchParams(
		"q=+incident+&namespace=operations&kind=materialized_view&tier=gold&pii=true&federated=true&examples=false",
	);
	expect(readCatalogFilters(params)).toEqual({
		q: "incident",
		namespace: "operations",
		kind: "materialized_view",
		tier: "gold",
		pii: true,
		federated: true,
		includeExample: false,
	});
});

it("treats absent, blank and malformed values as no filter", () => {
	const filters = readCatalogFilters(
		new URLSearchParams("q=+&namespace=&tier=platinum&pii=yes&federated=1&examples=no"),
	);
	expect(filters).toEqual({
		q: undefined,
		namespace: undefined,
		kind: undefined,
		tier: undefined,
		pii: undefined,
		federated: undefined,
		includeExample: false,
	});
	expect(hasActiveFilters(filters)).toBe(false);
});

it("changes only the named keys and keeps the selected table and tab", () => {
	const params = new URLSearchParams("table=a.b&tab=lineage&tier=gold");
	expect(catalogHref(params, { namespace: "ops & finance", tier: undefined })).toBe(
		"/catalog?table=a.b&tab=lineage&namespace=ops+%26+finance",
	);
	expect(catalogHref(params, CLEAR_FILTERS)).toBe("/catalog?table=a.b&tab=lineage");
	expect(catalogHref(new URLSearchParams("q=x"), CLEAR_FILTERS)).toBe("/catalog");
});

it("takes examples from the link first and the reader's choice otherwise", () => {
	const include = (query: string, chosen: boolean) =>
		readCatalogFilters(new URLSearchParams(query), chosen).includeExample;
	expect(include("", false)).toBe(false);
	expect(include("", true)).toBe(true);
	expect(include("examples=true", false)).toBe(true);
	expect(include("examples=false", true)).toBe(false);
});
