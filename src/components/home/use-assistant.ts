import { useQuery } from "@tanstack/react-query";
import { errorMessage } from "@/components/companion/assistant-panel";
import { type AssistantCapabilities, assistantApi, providerLabel } from "@/lib/assistant-api";
import { useChatSession, useHomeChat } from "@/lib/home-chat";

export interface Assistant {
	state: "ready" | "checking" | "off";
	/** One short line for the status pill. */
	label: string;
	/** Why it is off, in words for the reader. */
	reason: string | null;
	capabilities: AssistantCapabilities | null;
	person: string | null;
	/** Offered only when a second look may help. */
	retry: (() => void) | null;
}

/** Whether a question can be asked now, and if not why. */
export function useAssistant(): Assistant {
	const { person, stale, signIn } = useChatSession();
	const { lost } = useHomeChat();
	const status = useQuery({
		queryKey: ["assistant-capabilities"],
		queryFn: ({ signal }) => assistantApi.capabilities(signal),
		enabled: person !== null,
		staleTime: 60_000,
		retry: false,
	});
	const off = (reason: string, retry: (() => void) | null = null): Assistant => ({
		state: "off",
		label: "Assistant not available",
		reason,
		capabilities: null,
		person,
		retry,
	});
	if (!signIn) return off("The assistant needs a sign-in, which this preview does not have.");
	if (lost) return off(lost);
	if (person === null) return off("An active session is needed to ask a question.");
	if (stale) return off("Your session could not be checked just now. Your words are kept.");
	if (status.isPending)
		return {
			...off(""),
			state: "checking",
			label: "Checking the assistant…",
			reason: null,
		};
	if (status.isError) return off(errorMessage(status.error), () => void status.refetch());
	if (status.data.state !== "ready") return off(status.data.message);
	return {
		state: "ready",
		label: providerLabel(status.data.provider, status.data.model),
		reason: null,
		capabilities: status.data,
		person,
		retry: null,
	};
}
