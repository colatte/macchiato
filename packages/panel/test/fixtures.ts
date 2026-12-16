import type { Message } from "@repo/widget/types";

import type { Overview, Project, ProjectComment } from "../src/types.ts";

export const ME = "Victor";

export const project = (id: string, name: string): Project => ({
	id,
	name,
	url: `https://${id}.com.br`,
	key: `chave-${id}`,
	createdAt: "2026-01-01T00:00:00.000Z",
	connectedAt: "2026-01-01T00:00:00.000Z",
});

/** Cada mensagem é "autor: texto" (a de `ME`, escrita no painel), uma por minuto a partir de `hour`. */
export const comment = (
	id: string,
	projectId: string,
	hour: number,
	...lines: string[]
): ProjectComment => ({
	id,
	projectId,
	number: hour,
	page: "/",
	pageTitle: "Início",
	anchor: {
		tag: "p",
		id: "",
		path: ["p:1"],
		text: "",
		label: "",
		ref: "",
		heading: "",
		neighbors: [],
		x: 0.5,
		y: 0.5,
		word: null,
	},
	device: { width: 1280, height: 800, pixelRatio: 1, touch: false, userAgent: "" },
	resolvedAt: null,
	messages: lines.map((line, index): Message => {
		const [author = "", text = ""] = line.split(": ");
		const time = `${String(hour).padStart(2, "0")}:${String(index).padStart(2, "0")}`;
		return {
			id: `${id}-${index}`,
			author,
			text,
			createdAt: `2026-01-01T${time}:00.000Z`,
			fromPanel: author === ME,
		};
	}),
});

export const overview = (...comments: ProjectComment[]): Overview => ({
	projects: [project("padaria", "Padaria"), project("oficina", "Oficina")],
	comments,
	unreadable: [],
	seen: { all: "", comments: {} },
});
