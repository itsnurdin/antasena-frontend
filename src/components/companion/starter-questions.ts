/** Fixed starter questions. Choosing one only fills the box; the person sends it. */
export const GENERAL_STARTERS = [
	"What is Antasena?",
	"How is a table change approved?",
	"Who decides whether I get access to a dataset?",
	"What does each permission allow?",
] as const;

export const TABLE_STARTERS = [
	"What columns does this table have?",
	"Does this table contain personal data?",
	"What does its data contract declare?",
	"Where does this table's data come from?",
] as const;

const PAGE_STARTERS: { prefixes: string[]; questions: readonly string[] }[] = [
	{
		prefixes: ["/jobs", "/runs"],
		questions: [
			"Why do I see no run history?",
			"How is a job change approved?",
			"What happens when I save a job request?",
		],
	},
	{
		prefixes: ["/contracts", "/quality"],
		questions: [
			"Did the quality checks pass?",
			"What is a data contract?",
			"Are declared rules the same as results?",
		],
	},
	{
		prefixes: ["/privacy"],
		questions: [
			"What do the privacy labels mean?",
			"How can masked personal data be revealed?",
			"Does Lil Nurdin see personal data?",
		],
	},
	{
		prefixes: ["/access", "/settings"],
		questions: [
			"Who decides whether I get access to a dataset?",
			"What does each permission allow?",
			"How long does my sign-in last?",
		],
	},
	{
		prefixes: ["/changes", "/metadata", "/tables"],
		questions: [
			"How is a table change approved?",
			"What is a record-only request?",
			"Does saving a request change anything?",
		],
	},
	{
		prefixes: ["/catalog"],
		questions: [
			"How is lineage built?",
			"Why is a table missing for me?",
			"What is the difference between declared and undeclared tables?",
		],
	},
];

/** Starters that fit the page the person is on; the general list elsewhere. Never sent for them. */
export function startersFor(pathname: string | null | undefined): readonly string[] {
	const path = pathname ?? "";
	const match = PAGE_STARTERS.find(({ prefixes }) =>
		prefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`)),
	);
	return match ? match.questions : GENERAL_STARTERS;
}
