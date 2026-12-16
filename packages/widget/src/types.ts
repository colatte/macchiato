/** Tudo o que ajuda a reencontrar o mesmo ponto depois que a página muda. */
export type Anchor = {
	tag: string;
	id: string;
	/** Do elemento até o body, cada passo como "li:3" (terceiro li entre os irmãos). */
	path: string[];
	text: string;
	label: string;
	/** Nome do arquivo em src ou href, sem o hash de build. */
	ref: string;
	/** Título que vem antes do elemento na página. */
	heading: string;
	/** Elementos da mesma tag logo antes e logo depois: quem não é o ponto marcado. */
	neighbors: string[];
	/** Posição dentro do elemento, de 0 a 1. */
	x: number;
	y: number;
	/** Letras em volta do toque, para o pin seguir a palavra quando a linha quebra em outro lugar. */
	word: { before: string; after: string } | null;
};

export type Device = {
	width: number;
	height: number;
	pixelRatio: number;
	touch: boolean;
	userAgent: string;
};

export type Message = {
	id: string;
	author: string;
	text: string;
	createdAt: string;
	/** Escrita por quem está logado no painel. O nome não prova nada: quem tem o link escolhe o seu. */
	fromPanel: boolean;
};

export type Comment = {
	id: string;
	number: number;
	page: string;
	pageTitle: string;
	anchor: Anchor;
	device: Device;
	resolvedAt: string | null;
	messages: Message[];
};

export type NewMessage = Pick<Message, "author" | "text">;

export type NewComment = Pick<Comment, "page" | "pageTitle" | "anchor" | "device"> & NewMessage;
