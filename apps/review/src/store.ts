import { randomUUID } from "node:crypto";

import type { Comment, Message, NewComment, NewMessage } from "@repo/widget/types";
import { z } from "zod";

import { readJson, writeJson } from "./files.ts";
import { HttpError } from "./http.ts";

// Solto: campo que esta versão não conhece continua no arquivo depois da próxima gravação.
const saved: z.ZodType<Comment[]> = z.array(
	z.looseObject({
		id: z.string(),
		number: z.number(),
		page: z.string(),
		pageTitle: z.string(),
		anchor: z.looseObject({
			tag: z.string(),
			id: z.string(),
			path: z.array(z.string()),
			text: z.string(),
			label: z.string(),
			ref: z.string(),
			heading: z.string(),
			neighbors: z.array(z.string()),
			x: z.number(),
			y: z.number(),
			word: z.looseObject({ before: z.string(), after: z.string() }).nullable(),
		}),
		device: z.looseObject({
			width: z.number(),
			height: z.number(),
			pixelRatio: z.number(),
			touch: z.boolean(),
			userAgent: z.string(),
		}),
		resolvedAt: z.string().nullable(),
		messages: z
			.array(
				z.looseObject({
					id: z.string(),
					author: z.string(),
					text: z.string(),
					createdAt: z.string(),
					fromPanel: z.boolean(),
				}),
			)
			.min(1),
	}),
);

const message = ({ author, text }: NewMessage, fromPanel: boolean): Message => ({
	id: randomUUID(),
	author,
	text,
	fromPanel,
	createdAt: new Date().toISOString(),
});

/** Comentários de um projeto, num arquivo JSON. */
export function openStore(file: string) {
	let comments = readJson(file, saved, []);
	const listeners = new Set<() => void>();
	let isClosed = false;

	/** Grava antes de valer: se o disco recusar, ninguém vê o que não ficou guardado. */
	function save(next: Comment[]) {
		if (isClosed) throw new HttpError(404);
		writeJson(file, next);
		comments = next;
		for (const listener of listeners) listener();
	}

	function change(id: string, apply: (comment: Comment) => Comment): Comment | null {
		const comment = comments.find((one) => one.id === id);
		if (!comment) return null;
		const changed = apply(comment);
		save(comments.map((one) => (one === comment ? changed : one)));
		return changed;
	}

	return {
		list: () => comments,
		add({ author, text, ...rest }: NewComment): Comment {
			const comment: Comment = {
				...rest,
				id: randomUUID(),
				// Pelo maior, e não pela conta: com um excluído no meio, a conta repetiria um número.
				number: Math.max(0, ...comments.map((one) => one.number)) + 1,
				resolvedAt: null,
				messages: [message({ author, text }, false)],
			};
			save([...comments, comment]);
			return comment;
		},
		/**
		 * `fromPanel`: escrita por quem está logado no painel, e não por quem tem o link. A do cliente
		 * reabre a conversa resolvida; sem isso, ficaria fora da lista do que espera resposta.
		 */
		reply: (id: string, reply: NewMessage, fromPanel = false) =>
			change(id, (comment) => ({
				...comment,
				resolvedAt: fromPanel ? comment.resolvedAt : null,
				messages: [...comment.messages, message(reply, fromPanel)],
			})),
		resolve: (id: string, resolved: boolean) =>
			change(id, (comment) => ({
				...comment,
				resolvedAt: resolved ? new Date().toISOString() : null,
			})),
		remove(id: string): Comment | null {
			const comment = comments.find((one) => one.id === id);
			if (comment) save(comments.filter((one) => one !== comment));
			return comment ?? null;
		},
		/** Projeto excluído: um pedido que já estava a caminho não pode criar o arquivo de novo. */
		close() {
			isClosed = true;
		},
		subscribe(listener: () => void) {
			listeners.add(listener);
			return () => void listeners.delete(listener);
		},
	};
}

export type Store = ReturnType<typeof openStore>;
