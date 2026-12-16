import { randomUUID } from "node:crypto";

import type { Comment, Message, NewComment, NewMessage } from "@repo/widget/types";

import { readJson, writeJson } from "./files.ts";

const message = ({ author, text }: NewMessage, fromPanel: boolean): Message => ({
	id: randomUUID(),
	author,
	text,
	fromPanel,
	createdAt: new Date().toISOString(),
});

/** Comentários de um projeto, num arquivo JSON. */
export function openStore(file: string) {
	let comments = readJson<Comment[]>(file, []);
	const listeners = new Set<() => void>();

	/** Grava antes de valer: se o disco recusar, ninguém vê o que não ficou guardado. */
	function save(next: Comment[]) {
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
				number: comments.length + 1,
				resolvedAt: null,
				messages: [message({ author, text }, false)],
			};
			save([...comments, comment]);
			return comment;
		},
		/** `fromPanel`: escrita por quem está logado no painel, e não por quem tem o link. */
		reply: (id: string, reply: NewMessage, fromPanel = false) =>
			change(id, (comment) => ({
				...comment,
				messages: [...comment.messages, message(reply, fromPanel)],
			})),
		resolve: (id: string, resolved: boolean) =>
			change(id, (comment) => ({
				...comment,
				resolvedAt: resolved ? new Date().toISOString() : null,
			})),
		subscribe(listener: () => void) {
			listeners.add(listener);
			return () => void listeners.delete(listener);
		},
	};
}

export type Store = ReturnType<typeof openStore>;
