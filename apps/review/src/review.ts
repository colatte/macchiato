import type { IncomingMessage, ServerResponse } from "node:http";

import { LIMITS } from "@repo/widget/limits";
import { staysOnSite } from "@repo/widget/page";
import { z } from "zod";

import { sendAsset } from "./asset.ts";
import { HttpError, readBody, sendJson, stream } from "./http.ts";
import { createLimiter, createSlots } from "./limiter.ts";
import type { Projects } from "./projects.ts";

export const REVIEW = "/__macchiato/";

// Ninguém comenta tanto à mão; um link na mão errada, sim.
const WRITES = 30;
const WRITES_WINDOW = 60_000;
// Cada aba aberta segura uma conexão, e um escritório inteiro sai pelo mesmo endereço.
const OPEN_PER_ADDRESS = 30;
const OPEN_PER_PROJECT = 200;
const MAX_COMMENTS = 2000;
const MAX_MESSAGES = 200;

const line = (max: number) => z.string().max(max);

const newMessage = z.object({
	author: line(LIMITS.author).trim().min(1),
	text: line(LIMITS.message).trim().min(1),
});

const newComment = newMessage.extend({
	page: line(LIMITS.page).refine(staysOnSite),
	pageTitle: line(LIMITS.pageTitle),
	anchor: z.object({
		tag: line(LIMITS.tag),
		id: line(LIMITS.id),
		path: z.array(line(LIMITS.tag + 10)).max(LIMITS.path),
		text: line(LIMITS.text),
		label: line(LIMITS.text),
		ref: line(LIMITS.ref),
		heading: line(LIMITS.text),
		neighbors: z.array(line(LIMITS.text)).max(LIMITS.neighbors),
		x: z.number().min(0).max(1),
		y: z.number().min(0).max(1),
		word: z.object({ before: line(LIMITS.word), after: line(LIMITS.word) }).nullable(),
	}),
	device: z.object({
		width: z.number(),
		height: z.number(),
		pixelRatio: z.number(),
		// Aba aberta antes deste campo existir ainda envia sem ele.
		touch: z.boolean().default(false),
		userAgent: line(LIMITS.userAgent),
	}),
});

export const resolution = z.object({ resolved: z.boolean() });

type Options = {
	projects: Projects;
	widget: () => Buffer;
	font: () => Buffer;
	addressHeader?: string | undefined;
};

/** O que o widget usa, de dentro do site do cliente. A chave do link é a única credencial. */
export function createReview({ projects, widget, font, addressHeader }: Options) {
	const countWrite = createLimiter(WRITES, WRITES_WINDOW, addressHeader);
	const takeSlot = createSlots(OPEN_PER_ADDRESS, OPEN_PER_PROJECT, addressHeader);

	async function api(request: IncomingMessage, response: ServerResponse, path: string[]) {
		const [key = "", resource, id, action] = path;
		const project = projects.byKey(key);
		const store = project && projects.commentsOf(project.id);
		if (!project || !store) throw new HttpError(404);
		const route = [request.method, resource, id && ":id", action].filter(Boolean).join(" ");

		if (request.method !== "GET") countWrite(request);

		if (route === "GET comments") {
			projects.connected(project);
			sendJson(response, store.list());
		} else if (route === "GET events") {
			const release = takeSlot(request, project.id);
			stream(response, (listener) => {
				const stops = [
					release,
					store.subscribe(listener),
					// Link trocado: quem ficou com a página aberta também sai.
					projects.subscribe(() => {
						if (!projects.byKey(key)) response.destroy();
					}),
				];
				return () => stops.forEach((stop) => stop());
			});
		} else if (route === "POST comments") {
			if (store.list().length >= MAX_COMMENTS) throw new HttpError(409);
			sendJson(response, store.add(await readBody(request, newComment)));
		} else if (route === "POST comments :id replies" && id) {
			const comment = store.list().find((one) => one.id === id);
			if (comment && comment.messages.length >= MAX_MESSAGES) throw new HttpError(409);
			sendJson(response, store.reply(id, await readBody(request, newMessage)));
		} else if (route === "PATCH comments :id" && id) {
			const { resolved } = await readBody(request, resolution);
			sendJson(response, store.resolve(id, resolved));
		} else throw new HttpError(404);
	}

	return async (request: IncomingMessage, response: ServerResponse, pathname: string) => {
		// O site do cliente fica em outro endereço. Sem cookie aqui, liberar a origem não expõe nada.
		response.setHeader("access-control-allow-origin", "*");
		const path = pathname.slice(REVIEW.length);
		if (request.method === "OPTIONS") {
			response.writeHead(204, {
				"access-control-allow-methods": "GET, POST, PATCH",
				"access-control-allow-headers": "content-type",
				"access-control-max-age": "86400",
			});
			response.end();
		} else if (path === "widget.js")
			sendAsset(request, response, "text/javascript; charset=utf-8", widget());
		else if (path === "font.woff2") sendAsset(request, response, "font/woff2", font());
		else if (path.startsWith("api/"))
			await api(request, response, path.slice("api/".length).split("/"));
		else throw new HttpError(404);
	};
}

export type Review = ReturnType<typeof createReview>;
