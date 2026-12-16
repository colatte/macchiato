import type { Comment } from "@repo/widget/types";

import type { Overview, Project, Seen, Session } from "./types.ts";

export class ApiError extends Error {
	readonly status: number;
	constructor(status: number) {
		super(String(status));
		this.status = status;
	}
}

let expired = () => {};
/** A sessão acabou, por prazo ou por ter saído em outra aba. Só uma tela cuida disso. */
export function whenExpired(then: () => void) {
	expired = then;
}

/** Sem limite, um pedido que o servidor nunca responde prenderia a janela que espera por ele. */
const PATIENCE = 20_000;

async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
	const response = await fetch(`/api/${path}`, {
		method,
		signal: AbortSignal.timeout(PATIENCE),
		...(body === undefined
			? {}
			: { body: JSON.stringify(body), headers: { "content-type": "application/json" } }),
	});
	if (response.status === 401) expired();
	if (!response.ok) throw new ApiError(response.status);
	return response.json();
}

export type Details = Pick<Project, "name" | "url">;

const commentPath = (projectId: string, id: string) => `projects/${projectId}/comments/${id}`;

export const api = {
	session: () => call<Session>("session"),
	setup: (code: string, name: string, password: string) =>
		call<Session>("setup", "POST", { code, name, password }),
	login: (password: string) => call<Session>("login", "POST", { password }),
	logout: () => call<Session>("logout", "POST", {}),
	overview: () => call<Overview>("overview"),
	addProject: (details: Details) => call<Project>("projects", "POST", details),
	editProject: (id: string, details: Details) =>
		call<Project>(`projects/${id}`, "PATCH", details),
	renewLink: (id: string) => call<Project>(`projects/${id}/key`, "POST", {}),
	reply: (projectId: string, id: string, text: string) =>
		call<Comment>(`${commentPath(projectId, id)}/replies`, "POST", { text }),
	/** Sem `commentId`, marca tudo como lido até ali. */
	markSeen: (until: string, commentId?: string) =>
		call<Seen>("seen", "POST", { until, commentId }),
	resolve: (projectId: string, id: string, resolved: boolean) =>
		call<Comment>(commentPath(projectId, id), "PATCH", { resolved }),
	removeProject: (id: string) => call<{ id: string }>(`projects/${id}`, "DELETE"),
	removeComment: (projectId: string, id: string) =>
		call<{ id: string }>(commentPath(projectId, id), "DELETE"),
	watch(onChange: () => void) {
		const events = new EventSource("/api/events");
		events.addEventListener("message", onChange);
		// Na reconexão pode ter passado mudança sem aviso.
		events.addEventListener("open", onChange);
		return () => events.close();
	},
};
