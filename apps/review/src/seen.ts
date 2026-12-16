import type { Seen } from "@repo/panel/types";
import { z } from "zod";

import { readJson, writeJson } from "./files.ts";

const saved = z.looseObject({ all: z.string(), comments: z.record(z.string(), z.string()) });

/** Até onde a dona da conta já leu: no geral e em cada conversa. */
export function openSeen(file: string) {
	let seen = readJson<Seen>(file, saved, { all: "", comments: {} });
	const listeners = new Set<() => void>();

	return {
		get: () => seen,
		/** Sem `commentId`, vale para tudo. A marca só avança. */
		mark(until: string, commentId?: string): Seen {
			const all = commentId || until < seen.all ? seen.all : until;
			const comments = { ...seen.comments };
			if (commentId && until > (comments[commentId] ?? "")) comments[commentId] = until;
			const next = {
				all,
				comments: Object.fromEntries(
					Object.entries(comments).filter(([, moment]) => moment > all),
				),
			};
			writeJson(file, next);
			seen = next;
			for (const listener of listeners) listener();
			return seen;
		},
		subscribe(listener: () => void) {
			listeners.add(listener);
			return () => void listeners.delete(listener);
		},
	};
}

export type SeenStore = ReturnType<typeof openSeen>;
