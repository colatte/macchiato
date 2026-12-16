import { randomBytes } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";

import type { Overview, Session } from "@repo/panel/types";
import { LIMITS } from "@repo/widget/limits";
import { z } from "zod";

import type { Account } from "./account.ts";
import { sendAsset } from "./asset.ts";
import { HttpError, readBody, send, sendJson, stream, withErrors } from "./http.ts";
import { createLimiter } from "./limiter.ts";
import type { Projects } from "./projects.ts";
import type { SeenStore } from "./seen.ts";
import { resolution, REVIEW, type Review } from "./review.ts";

const COOKIE = "macchiato";
const TRIES = 10;
const TRIES_WINDOW = 15 * 60 * 1000;

const name = z.string().trim().min(1).max(LIMITS.author);
const password = z.string().min(10).max(200);
const setup = z.object({ code: z.string().max(100), name, password });
const login = z.object({ password: z.string().max(200) });
const reply = z.object({ text: z.string().trim().min(1).max(LIMITS.message) });
const mark = z.object({
	until: z.iso.datetime(),
	commentId: z.uuid().optional(),
});
const details = z.object({
	name,
	// Vira link no painel: só http e https, e só a origem.
	url: z
		.url({ protocol: /^https?$/ })
		.max(LIMITS.page)
		.transform((url) => new URL(url).origin),
});

const page = (theme: string, nonce: string) => `<!doctype html>
<html lang="pt-BR" data-theme="${theme}">
	<head>
		<meta charset="utf-8" />
		<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
		<meta name="robots" content="noindex" />
		<meta name="color-scheme" content="${theme === "system" ? "light dark" : theme}" />
		<meta name="style-nonce" nonce="${nonce}" />
		<meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />
		<meta name="theme-color" content="#141414" media="(prefers-color-scheme: dark)" />
		<title>Macchiato</title>
		<link rel="icon" href="/icon.svg" />
		<link rel="stylesheet" href="/panel.css" />
		<script src="/panel.js" type="module"></script>
	</head>
	<body>
		<div id="root"></div>
	</body>
</html>
`;

const ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M16 2a14 14 0 1 1 0 28H5a3 3 0 0 1-3-3V16A14 14 0 0 1 16 2Z" fill="#111"/><circle cx="16" cy="16" r="5" fill="#ffb224"/></svg>`;

type Options = {
	account: Account;
	projects: Projects;
	seen: SeenStore;
	review: Review;
	script: () => Buffer;
	style: () => Buffer;
	addressHeader?: string | undefined;
};

const tokenOf = (request: IncomingMessage) =>
	new RegExp(`(?:^|; )${COOKIE}=([\\w-]+)`).exec(request.headers.cookie ?? "")?.[1] ?? "";

/** O tema escolhido no painel, já na página: se viesse pelo script, ela piscaria clara ao abrir. */
const themeOf = (request: IncomingMessage) =>
	/(?:^|; )macchiato-tema=(light|dark)(?:;|$)/.exec(request.headers.cookie ?? "")?.[1] ??
	"system";

/** O servidor principal: o painel, a conta e, para os sites dos clientes, a revisão. */
export function createPanel({
	account,
	projects,
	seen,
	review,
	script,
	style,
	addressHeader,
}: Options) {
	// Conta antes de conferir, para uma rajada em paralelo não passar do limite.
	const countTry = createLimiter(TRIES, TRIES_WINDOW, addressHeader);

	function setCookie(request: IncomingMessage, response: ServerResponse, token: string) {
		const secure = request.headers["x-forwarded-proto"] === "https" ? "; Secure" : "";
		const age = token ? 30 * 24 * 60 * 60 : 0;
		response.setHeader(
			"set-cookie",
			`${COOKIE}=${token}; Path=/; Max-Age=${age}; HttpOnly; SameSite=Strict${secure}`,
		);
	}

	async function enter(
		request: IncomingMessage,
		response: ServerResponse,
		attempt: () => Promise<string | null>,
	) {
		const { forget } = countTry(request);
		const token = await attempt();
		if (!token) throw new HttpError(403);
		forget();
		setCookie(request, response, token);
		sendJson(response, { state: "in", name: account.nameOf(token) ?? "" } satisfies Session);
	}

	async function api(request: IncomingMessage, response: ServerResponse, path: string) {
		// Outro site, ou outra porta desta máquina, não escreve com o cookie de quem está logado.
		const { origin, host } = request.headers;
		const isOwn = origin && URL.canParse(origin) && new URL(origin).host === host;
		if (request.method !== "GET" && !isOwn) {
			throw new HttpError(403);
		}
		const token = tokenOf(request);
		const who = account.nameOf(token);

		if (path === "session" && request.method === "GET") {
			const session: Session = who
				? { state: "in", name: who }
				: { state: account.exists() ? "login" : "setup" };
			return sendJson(response, session);
		}
		if (path === "setup" && request.method === "POST") {
			const given = await readBody(request, setup);
			return enter(request, response, () =>
				account.create(given.code, given.name, given.password),
			);
		}
		if (path === "login" && request.method === "POST") {
			const given = await readBody(request, login);
			return enter(request, response, () => account.login(given.password));
		}
		if (!who) throw new HttpError(401);

		const [resource, id, inner, commentId, action] = path.split("/");
		const route = [
			request.method,
			resource,
			id && ":id",
			inner,
			commentId && ":comment",
			action,
		]
			.filter(Boolean)
			.join(" ");

		if (route === "POST logout") {
			account.logout(token);
			setCookie(request, response, "");
			sendJson(response, { state: "login" } satisfies Session);
		} else if (route === "GET overview") {
			const overview: Overview = { ...projects.overview(), seen: seen.get() };
			sendJson(response, overview);
		} else if (route === "GET events") {
			stream(response, (listener) => {
				const stops = [projects.subscribe(listener), seen.subscribe(listener)];
				return () => stops.forEach((stop) => stop());
			});
		} else if (route === "POST seen") {
			const { until, commentId } = await readBody(request, mark);
			sendJson(response, seen.mark(until, commentId));
		} else if (route === "POST projects")
			sendJson(response, projects.add(await readBody(request, details)));
		else if (route === "PATCH projects :id" && id)
			sendJson(response, projects.edit(id, await readBody(request, details)));
		else if (route === "POST projects :id key" && id) sendJson(response, projects.renewKey(id));
		else if (route === "DELETE projects :id" && id) {
			sendJson(response, projects.remove(id) && { id });
		} else if (route === "DELETE projects :id comments :comment" && id && commentId) {
			sendJson(response, projects.commentsOf(id)?.remove(commentId) && { id: commentId });
		} else if (route === "POST projects :id comments :comment replies" && id && commentId) {
			const { text } = await readBody(request, reply);
			sendJson(
				response,
				projects.commentsOf(id)?.reply(commentId, { author: who, text }, true),
			);
		} else if (route === "PATCH projects :id comments :comment" && id && commentId) {
			const { resolved } = await readBody(request, resolution);
			sendJson(response, projects.commentsOf(id)?.resolve(commentId, resolved));
		} else throw new HttpError(404);
	}

	return withErrors((request, response, pathname) => {
		if (pathname.startsWith(REVIEW)) return review(request, response, pathname);
		if (pathname.startsWith("/api/")) {
			return api(request, response, pathname.slice("/api/".length));
		}
		if (pathname === "/panel.js") {
			return sendAsset(request, response, "text/javascript; charset=utf-8", script());
		}
		if (pathname === "/panel.css") {
			return sendAsset(request, response, "text/css; charset=utf-8", style());
		}
		if (pathname === "/icon.svg") return send(response, 200, "image/svg+xml", ICON);
		// O Radix cria um <style> para travar a rolagem atrás de uma janela; o nonce libera só ele.
		const nonce = randomBytes(16).toString("base64");
		response.setHeader(
			"content-security-policy",
			`default-src 'self'; style-src 'self' 'nonce-${nonce}'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`,
		);
		response.setHeader("referrer-policy", "no-referrer");
		send(response, 200, "text/html; charset=utf-8", page(themeOf(request), nonce));
	});
}
