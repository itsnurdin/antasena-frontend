import { ApiError } from "./api";

/** Why Airflow history is missing, when the server said something a reader can act on. */
export function airflowProblem(error: unknown): string | null {
	if (!(error instanceof ApiError)) return null;
	if (error.status === 502 && /authentication/i.test(error.message))
		return "Antasena could not sign in to Airflow. An operator has to fix that; it says nothing about the jobs.";
	if (error.status === 503) return "Airflow execution history is currently unavailable.";
	return null;
}
