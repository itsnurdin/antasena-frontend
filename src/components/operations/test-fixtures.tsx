import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import type { Session, WorkflowRequest } from "@/lib/operations-api";

export const session: Session = {
	person_id: "fixture-person",
	email: "fixture@example.test",
	display_name: "Fixture Person",
	permissions: ["access:submit", "job:submit", "metadata:submit"],
	namespaces: ["fixture"],
	access_expires_at: null,
	auth_mode: "oidc",
	workflows_enabled: true,
};
export const item: WorkflowRequest = {
	id: "fixture-request",
	kind: "access",
	namespace: "fixture",
	actor: "fixture-requester",
	status: "recorded",
	revision: 1,
	created_at: 4102444800,
	body: {
		kind: "access",
		namespace: "fixture",
		title: "Fixture access review",
		justification: "Review-only fixture request",
		spec: {},
		assets: {},
		dataset: "fixture.table",
		scope: "read",
		proposed_change: "",
		intent: "create",
		placement_database: null,
		validation: null,
	},
	applied: false,
	execution: "disabled",
	note: "Record only, not applied. Fixture note from the server.",
};
export function view(children: ReactNode) {
	const client = new QueryClient({
		defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
	});
	return {
		...render(children, {
			wrapper: ({ children }) => (
				<QueryClientProvider client={client}>{children}</QueryClientProvider>
			),
		}),
		client,
	};
}
