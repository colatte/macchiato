import { Refused } from "./refused.ts";
import type { Comment, NewComment, NewMessage } from "./types.ts";

const RETRY = 60_000;

const REASONS: Record<number, string> = {
	404: "Este link de revisão não vale mais. Peça o novo a quem mandou.",
	429: "Foram muitos envios seguidos. Espere um minuto e tente de novo.",
};
const FULL_PROJECT = "Este site chegou ao limite de comentários. Avise quem mandou o link.";
const FULL_THREAD = "Esta conversa chegou ao limite de respostas. Continue em um comentário novo.";

export function createApi(base: string, key: string) {
	const root = `${base}api/${encodeURIComponent(key)}/`;

	/** `full`: o que dizer quando não cabe mais. */
	async function call<T>(
		path: string,
		method = "GET",
		body?: unknown,
		full?: string,
	): Promise<T> {
		const response = await fetch(root + path, {
			method,
			...(body === undefined
				? {}
				: { body: JSON.stringify(body), headers: { "content-type": "application/json" } }),
		});
		const reason = response.status === 409 ? full : REASONS[response.status];
		if (reason) throw new Refused(reason);
		if (!response.ok) throw new Error(`${method} ${path}: ${response.status}`);
		return response.json();
	}

	return {
		list: () => call<Comment[]>("comments"),
		add: (comment: NewComment) => call<Comment>("comments", "POST", comment, FULL_PROJECT),
		reply: (id: string, reply: NewMessage) =>
			call<Comment>(`comments/${id}/replies`, "POST", reply, FULL_THREAD),
		resolve: (id: string, resolved: boolean) =>
			call<Comment>(`comments/${id}`, "PATCH", { resolved }),
		/** Avisa quando outra pessoa mexe nos comentários. */
		watch(onChange: () => void) {
			let events: EventSource;
			let retry: ReturnType<typeof setTimeout>;
			function connect() {
				events = new EventSource(`${root}events`);
				events.addEventListener("message", onChange);
				// Na reconexão (celular que dormiu) pode ter passado mudança sem aviso.
				events.addEventListener("open", onChange);
				// Queda de rede o navegador refaz sozinho; de uma recusa do servidor ele desiste.
				events.addEventListener("error", () => {
					if (events.readyState === EventSource.CLOSED)
						retry = setTimeout(connect, RETRY);
				});
			}
			connect();
			return () => {
				clearTimeout(retry);
				events.close();
			};
		},
	};
}

export type Api = ReturnType<typeof createApi>;
