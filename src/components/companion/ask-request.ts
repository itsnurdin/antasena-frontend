/**
 * "Ask Lil Nurdin about this table": a page asks the companion to open with one table chosen.
 * Nothing is sent by this request. The person still reads the disclosure and presses Send.
 * The companion answers `handled` only when it can really show the chat (visible, signed in).
 */
export const ASK_EVENT = "lil-nurdin:ask";

export interface AskDetail {
	/** Empty when the question is not about one table. */
	datasetId: string;
	/** Text for the message box. The person still sends it. */
	question?: string;
	handled: boolean;
}

export function requestAsk(datasetId: string, question?: string): boolean {
	const detail: AskDetail = { datasetId, question, handled: false };
	window.dispatchEvent(new CustomEvent<AskDetail>(ASK_EVENT, { detail }));
	return detail.handled;
}

export function onAsk(handler: (detail: AskDetail) => void): () => void {
	const listener = (event: Event) => handler((event as CustomEvent<AskDetail>).detail);
	window.addEventListener(ASK_EVENT, listener);
	return () => window.removeEventListener(ASK_EVENT, listener);
}
