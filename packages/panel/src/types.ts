import type { Comment } from "@repo/widget/types";

export type Project = {
	id: string;
	name: string;
	/** Endereço do site, sem caminho: o comentário já diz a página. */
	url: string;
	/** Vai no link da revisão. Quem tem a chave lê e comenta. */
	key: string;
	createdAt: string;
	/** Primeira vez que o site chamou o servidor com esta chave. Nulo: falta instalar. */
	connectedAt: string | null;
};

export type ProjectComment = Comment & { projectId: string };

/** Até quando cada mensagem já foi lida: no geral e por conversa. Datas em ISO. */
export type Seen = { all: string; comments: Record<string, string> };

export type Overview = {
	projects: Project[];
	comments: ProjectComment[];
	/** Projetos cujo arquivo de comentários o servidor não conseguiu ler. */
	unreadable: string[];
	seen: Seen;
};

export type Session = { state: "setup" | "login" } | { state: "in"; name: string };
