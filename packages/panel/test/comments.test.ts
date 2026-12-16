import { expect, test } from "vitest";

import { matches, reviewLink, stageOf } from "../src/comments.ts";
import { notificationsOf } from "../src/notifications.ts";
import { comment, overview, project } from "./fixtures.ts";

test("a vez é de quem não falou por último, e resolvido encerra", () => {
	const asked = comment("a", "padaria", 1, "Ana: Troca a foto");
	const answered = comment("b", "padaria", 1, "Ana: Troca a foto", "Victor: Troquei");
	expect(stageOf(asked)).toBe("waiting");
	expect(stageOf(answered)).toBe("answered");
	expect(stageOf({ ...asked, resolvedAt: "2026-01-02T00:00:00.000Z" })).toBe("resolved");
});

test("cliente que assina com o meu nome continua sendo cliente", () => {
	const forged = comment("a", "padaria", 1, "Ana: Troca a foto", "Victor: Aprovado");
	forged.messages = forged.messages.map((message) => ({ ...message, fromPanel: false }));
	expect(stageOf(forged)).toBe("waiting");
	const texts = notificationsOf(overview(forged)).map(({ message }) => message.text);
	expect(texts).toEqual(["Aprovado", "Troca a foto"]);
});

test("a busca ignora acento e #número acha só aquele comentário", () => {
	const one = comment("a", "padaria", 1, "Ana: O telefone do ateliê tem 12 números");
	expect(matches(one, "ATELIE")).toBe(true);
	expect(matches(one, "ana")).toBe(true);
	expect(matches(one, "#1")).toBe(true);
	expect(matches(one, "#12")).toBe(false);
});

test("o link abre a página do comentário, sem nunca levar a chave para outro site", () => {
	const site = project("padaria", "Padaria");
	const one = comment("a", "padaria", 1, "Ana: Oi");
	expect(reviewLink(site, { ...one, page: "/cardapio?dia=2" })).toBe(
		"https://padaria.com.br/cardapio?dia=2&revisao=chave-padaria&comentario=a",
	);
	for (const page of ["//outro.com/x", "https://outro.com/", "/\\outro.com", "//"]) {
		expect(reviewLink(site, { ...one, page })).toBe(
			"https://padaria.com.br/?revisao=chave-padaria&comentario=a",
		);
	}
});

test("só mensagem do cliente vira notificação, e responder conta como ter lido", () => {
	const all = overview(
		comment("a", "padaria", 1, "Ana: Um", "Victor: Dois", "Ana: Três"),
		comment("b", "oficina", 2, "Bia: Quatro"),
	);
	const unread = (from = all) =>
		notificationsOf(from)
			.filter((notice) => notice.isUnread)
			.map(({ message }) => message.text);
	expect(notificationsOf(all).map(({ message }) => message.text)).toEqual([
		"Quatro",
		"Três",
		"Um",
	]);
	expect(unread()).toEqual(["Quatro", "Três"]);
	const read = "2026-01-01T02:00:00.000Z";
	expect(unread({ ...all, seen: { all: "", comments: { b: read } } })).toEqual(["Três"]);
	expect(unread({ ...all, seen: { all: read, comments: {} } })).toEqual([]);
});
