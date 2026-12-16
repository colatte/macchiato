import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import {
	createServer,
	request as rawRequest,
	type IncomingHttpHeaders,
	type Server,
} from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

import { LIMITS } from "@repo/widget/limits";
import type { Comment, NewComment } from "@repo/widget/types";
import { afterEach, beforeEach, expect, test } from "vitest";

import { createPreview } from "../src/preview.ts";
import { openProjects } from "../src/projects.ts";
import { createReview } from "../src/review.ts";

let folder: string;
let server: Server;
let origin: string;
let projectId: string;
let widget: Buffer;

const draft: NewComment = {
	page: "/",
	pageTitle: "Início",
	author: "Samira",
	text: "Trocar esta foto.",
	anchor: {
		tag: "img",
		id: "",
		path: ["img:1"],
		text: "",
		label: "Fachada",
		ref: "fachada.webp",
		heading: "",
		neighbors: [],
		x: 0.5,
		y: 0.5,
		word: null,
	},
	device: { width: 390, height: 844, pixelRatio: 3, touch: true, userAgent: "teste" },
};

const call = (path: string, method = "GET", body?: unknown) =>
	fetch(`${origin}${path}`, { method, body: body === undefined ? null : JSON.stringify(body) });

beforeEach(async () => {
	folder = mkdtempSync(join(tmpdir(), "macchiato-"));
	mkdirSync(join(folder, "site/servicos"), { recursive: true });
	writeFileSync(join(folder, "segredo.txt"), "segredo");
	writeFileSync(join(folder, "site/index.html"), "<body><h1>Oi</h1></body>");
	writeFileSync(join(folder, "site/404.html"), "<body>Não achei</body>");
	writeFileSync(join(folder, "site/servicos/sites.html"), "<body>Sites</body>");
	const projects = openProjects(join(folder, "dados"));
	projectId = projects.ensure({ name: "Teste", url: "http://localhost:1" }, "chave").id;
	widget = Buffer.from("widget ".repeat(500));
	const review = createReview({
		projects,
		widget: () => widget,
		font: () => Buffer.from("fonte"),
	});
	server = createServer(createPreview(join(folder, "site"), review));
	await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
	origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(() => {
	server.closeAllConnections();
	server.close();
	rmSync(folder, { recursive: true });
});

test("entrega as páginas do site com o widget colado", async () => {
	expect(await (await call("/")).text()).toBe(
		'<body><h1>Oi</h1><script src="/__macchiato/widget.js" defer></script></body>',
	);
	expect(await (await call("/servicos/sites")).text()).toContain("Sites");
	expect((await call("/nao-existe")).status).toBe(404);
	expect(await (await call("/__macchiato/font.woff2")).text()).toBe("fonte");
});

test("não entrega arquivo de fora da pasta do site", async () => {
	// fetch normaliza "..", então o pedido vai cru
	const body = await new Promise<string>((done) => {
		rawRequest(`${origin}/`, { path: "/..%2fsegredo.txt" }, (response) => {
			let text = "";
			response.on("data", (chunk) => (text += chunk));
			response.on("end", () => done(text));
		}).end();
	});
	expect(body).not.toContain("segredo");
});

test("comenta, responde, resolve e reabre, e tudo fica no arquivo", async () => {
	const base = "/__macchiato/api/chave/comments";
	const created: Comment = await (await call(base, "POST", draft)).json();
	expect(created).toMatchObject({
		number: 1,
		resolvedAt: null,
		messages: [{ author: "Samira" }],
	});

	await call(`${base}/${created.id}/replies`, "POST", { author: "Victor", text: "Feito." });
	await call(`${base}/${created.id}`, "PATCH", { resolved: true });
	const [saved]: Comment[] = JSON.parse(
		readFileSync(join(folder, `dados/comments/${projectId}.json`), "utf8"),
	);
	expect(saved?.messages.map((message) => message.text)).toEqual(["Trocar esta foto.", "Feito."]);
	expect(saved?.resolvedAt).not.toBeNull();

	const reopened: Comment = await (
		await call(`${base}/${created.id}`, "PATCH", { resolved: false })
	).json();
	expect(reopened.resolvedAt).toBeNull();
});

test("aceita comentário de aba antiga, que não informa a tela de toque", async () => {
	const { touch: _, ...device } = draft.device;
	const base = "/__macchiato/api/chave/comments";
	const created: Comment = await (await call(base, "POST", { ...draft, device })).json();
	expect(created.device.touch).toBe(false);
});

test("chave errada não lê nem escreve", async () => {
	expect((await call("/__macchiato/api/outra/comments")).status).toBe(404);
	expect((await call("/__macchiato/api/outra/comments", "POST", draft)).status).toBe(404);
});

test("aceita um ponto descrito no limite do widget e recusa o que passa dele", async () => {
	const base = "/__macchiato/api/chave/comments";
	const full = (extra: number): NewComment => {
		const text = (limit: number) => "a".repeat(limit + extra);
		return {
			...draft,
			anchor: {
				...draft.anchor,
				id: text(LIMITS.id),
				ref: text(LIMITS.ref),
				path: Array.from({ length: LIMITS.path + extra }, () => "div:1"),
				neighbors: Array.from({ length: LIMITS.neighbors }, () => text(LIMITS.text)),
				word: { before: text(LIMITS.word), after: text(LIMITS.word) },
			},
		};
	};
	expect((await call(base, "POST", full(0))).status).toBe(200);
	expect((await call(base, "POST", full(1))).status).toBe(400);
});

test("recusa comentário vazio, grande demais ou que não é JSON", async () => {
	const base = "/__macchiato/api/chave/comments";
	expect((await call(base, "POST", { ...draft, text: "  " })).status).toBe(400);
	expect((await call(base, "POST", { ...draft, text: "a".repeat(5000) })).status).toBe(400);
	expect((await fetch(`${origin}${base}`, { method: "POST", body: "{" })).status).toBe(400);
	expect(await (await call(base)).json()).toEqual([]);
});

test("o widget vai comprimido, e quem já tem a versão atual não baixa de novo", async () => {
	const ask = (headers: Record<string, string> = {}) =>
		new Promise<{ status: number; headers: IncomingHttpHeaders; body: Buffer }>((done) => {
			rawRequest(`${origin}/__macchiato/widget.js`, { headers }, async (response) => {
				const chunks: Buffer[] = [];
				for await (const chunk of response) chunks.push(chunk);
				const { statusCode: status = 0, headers: received } = response;
				done({ status, headers: received, body: Buffer.concat(chunks) });
			}).end();
		});
	const plain = await ask();
	expect(plain.headers["content-encoding"]).toBeUndefined();
	expect(plain.body).toEqual(widget);

	const small = await ask({ "accept-encoding": "br, gzip" });
	expect(small.headers).toMatchObject({ "content-encoding": "gzip", vary: "accept-encoding" });
	expect(small.headers["cache-control"]).toBe("no-cache");
	expect(gunzipSync(small.body)).toEqual(widget);

	const again = { "if-none-match": small.headers.etag ?? "" };
	expect(await ask(again)).toMatchObject({ status: 304, body: Buffer.alloc(0) });
	widget = Buffer.from("versão nova");
	expect((await ask(again)).status).toBe(200);
});
