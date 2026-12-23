import { expect, it } from "vitest";
import { airflowProblem } from "./airflow-error";
import { ApiError } from "./api";

it.each([
	[new ApiError(502, "Airflow authentication failed"), /could not sign in to Airflow/],
	[new ApiError(503, "Airflow execution history is unavailable"), /currently unavailable/],
])("explains what the server said (%s)", (error, text) => {
	expect(airflowProblem(error)).toMatch(text);
});

it("does not guess at anything else", () => {
	expect(airflowProblem(new ApiError(502, "Bad gateway"))).toBeNull();
	expect(airflowProblem(new Error("authentication"))).toBeNull();
});
