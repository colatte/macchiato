import { staysOnSite } from "@repo/widget/page";
import type { Comment } from "@repo/widget/types";

import type { Project, ProjectComment } from "./types.ts";

export type Stage = "waiting" | "answered" | "resolved";

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** De quem é a vez: se a última mensagem saiu do painel, a bola está com o cliente. */
export function stageOf(comment: Comment): Stage {
	if (comment.resolvedAt) return "resolved";
	return comment.messages.at(-1)?.fromPanel ? "answered" : "waiting";
}

export const lastActivity = (comment: Comment) =>
	[comment.messages.at(-1)?.createdAt ?? "", comment.resolvedAt ?? ""].toSorted().at(-1) ?? "";

export const byActivity = (a: Comment, b: Comment) =>
	lastActivity(b).localeCompare(lastActivity(a));

/** "#12" acha só o comentário 12; texto procura na conversa, nos nomes e na página. */
export function matches(comment: ProjectComment, search: string): boolean {
	const term = plain(search);
	if (/^#\d+$/.test(term)) return comment.number === Number(term.slice(1));
	return plain(
		[
			comment.page,
			comment.pageTitle,
			...comment.messages.flatMap(({ author, text }) => [author, text]),
		].join(" "),
	).includes(term);
}

/** Site de teste mora nesta máquina: aberto pelo celular, "localhost" seria o próprio celular. */
function originOf({ url }: Project): string {
	const site = new URL(url);
	if (site.hostname === "localhost") site.hostname = location.hostname;
	return site.origin;
}

export function reviewLink(project: Project, comment?: Comment): string {
	// Página guardada como "//outro.com" não pode levar a chave para outro endereço.
	const page = comment && staysOnSite(comment.page) ? comment.page : "/";
	const link = new URL(page, originOf(project));
	link.searchParams.set("revisao", project.key);
	if (comment) link.searchParams.set("comentario", comment.id);
	return link.href;
}

export const hostOf = ({ url }: Project) => new URL(url).host;

export const snippet = () =>
	`<script src="${location.origin}/__macchiato/widget.js" defer></script>`;

/** Onde está a linha do comentário na lista, para o foco voltar a ela. */
export const rowId = ({ id }: ProjectComment) => `comentario-${id}`;
