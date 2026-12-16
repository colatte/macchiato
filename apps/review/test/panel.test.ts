import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer, request, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { Overview, Project } from "@repo/panel/types";
import type { Comment, NewComment } from "@repo/widget/types";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { openAccount, type Account } from "../src/account.ts";
import { createPanel } from "../src/panel.ts";
import { openProjects } from "../src/projects.ts";
import { createReview } from "../src/review.ts";
import { openSeen } from "../src/seen.ts";

const PASSWORD = "senha de teste";

let folder: string;
let server: Server;
let origin: string;
let account: Account;

const comment: NewComment = {
	page: "/contato",
	pageTitle: "Contato",
	author: "Samira",
	text: "Trocar o telefone.",
	anchor: {
		tag: "p",
		id: "",
		path: ["p:1"],
		text: "3333-0000",
		label: "",
		ref: "",
		heading: "",
		neighbors: [],
		x: 0.5,
		y: 0.5,
		word: null,
	},
	device: { width: 390, height: 844, pixelRatio: 3, touch: true, userAgent: "teste" },
};

/** Cada pessoa chega com o próprio endereço, que a hospedagem informa neste cabeçalho. */
const ADDRESS = "x-teste-endereco";

function open() {
	account = openAccount(join(folder, "account.json"));
	const projects = openProjects(folder);
	const file = () => Buffer.from("");
	const review = createReview({ projects, widget: file, font: file, addressHeader: ADDRESS });
	const seen = openSeen(join(folder, "seen.json"));
	return createPanel({
		account,
		projects,
		seen,
		review,
		script: file,
		style: file,
		addressHeader: ADDRESS,
	});
}

type Call = { cookie?: string; from?: string; address?: string };

const call = (path: string, method = "GET", body?: unknown, { cookie, from, address }: Call = {}) =>
	fetch(`${origin}${path}`, {
		method,
		headers: {
			origin: from ?? origin,
			...(cookie ? { cookie } : {}),
			...(address ? { [ADDRESS]: address } : {}),
		},
		body: body === undefined ? null : JSON.stringify(body),
	});

const cookieOf = (response: Response) => response.headers.get("set-cookie")?.split(";")[0] ?? "";

const create = (code = account.code() ?? "") =>
	call("/api/setup", "POST", { code, name: "Victor", password: PASSWORD });

beforeEach(async () => {
	folder = mkdtempSync(join(tmpdir(), "macchiato-"));
	server = createServer(open());
	await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
	origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterEach(() => {
	server.closeAllConnections();
	server.close();
	rmSync(folder, { recursive: true });
});

test("só quem tem o código do terminal cria a conta, e uma vez só", async () => {
	expect(await (await call("/api/session")).json()).toEqual({ state: "setup" });
	expect((await create("errado")).status).toBe(403);
	const code = account.code() ?? "";
	const created = await create();
	expect(await created.json()).toEqual({ state: "in", name: "Victor" });
	expect((await create(code)).status).toBe(403);
	expect(readFileSync(join(folder, "account.json"), "utf8")).not.toContain(PASSWORD);
});

test("entra com a senha, continua depois de reiniciar e sai", async () => {
	await create();
	expect((await call("/api/login", "POST", { password: "outra senha" })).status).toBe(403);
	const response = await call("/api/login", "POST", { password: PASSWORD });
	const header = response.headers.get("set-cookie") ?? "";
	expect(header).toContain("HttpOnly");
	expect(header).toContain("SameSite=Strict");
	const cookie = cookieOf(response);

	server.removeAllListeners("request");
	server.on("request", open());
	expect(await (await call("/api/session", "GET", undefined, { cookie })).json()).toEqual({
		state: "in",
		name: "Victor",
	});
	await call("/api/logout", "POST", {}, { cookie });
	expect((await call("/api/overview", "GET", undefined, { cookie })).status).toBe(401);
});

test("muitas senhas erradas travam novas tentativas, até com a certa", async () => {
	await create();
	const statuses = await Promise.all(
		Array.from({ length: 12 }, async () => {
			return (await call("/api/login", "POST", { password: "chute" })).status;
		}),
	);
	expect(statuses.filter((status) => status === 429).length).toBe(2);
	expect((await call("/api/login", "POST", { password: PASSWORD })).status).toBe(429);
});

test("sem sessão nada do painel responde; de outra origem, nem com ela", async () => {
	const cookie = cookieOf(await create());
	const details = { name: "Site", url: "https://site.com" };
	for (const [path, method] of [
		["/api/overview", "GET"],
		["/api/events", "GET"],
		["/api/projects", "POST"],
		["/api/seen", "POST"],
		["/api/projects/x", "PATCH"],
		["/api/projects/x/comments/y", "PATCH"],
		["/api/projects/x/comments/y/replies", "POST"],
	] as const) {
		const body = method === "GET" ? undefined : details;
		expect((await call(path, method, body)).status, path).toBe(401);
	}
	for (const from of ["http://localhost:4310", "null"]) {
		const response = await call("/api/projects", "POST", details, { cookie, from });
		expect(response.status).toBe(403);
	}
	const { projects }: Overview = await (
		await call("/api/overview", "GET", undefined, { cookie })
	).json();
	expect(projects).toEqual([]);
});

test("cria projeto, recebe comentário do site, responde e resolve", async () => {
	const cookie = cookieOf(await create());
	const ask = async <T>(path: string, method = "GET", body?: unknown): Promise<T> =>
		(await call(path, method, body, { cookie })).json();

	const site = await ask<Project>("/api/projects", "POST", {
		name: "Padaria",
		url: "https://padaria.com/cardapio?x=1",
	});
	expect(site).toMatchObject({ url: "https://padaria.com", connectedAt: null });
	const other = await ask<Project>("/api/projects", "POST", {
		name: "Outro",
		url: "https://outro.com",
	});

	// O site do cliente, em outra origem e sem cookie.
	const review = `/__macchiato/api/${site.key}/comments`;
	const from = "https://padaria.com";
	const listed = await call(review, "GET", undefined, { from });
	expect(listed.headers.get("access-control-allow-origin")).toBe("*");
	expect((await call(review, "OPTIONS", undefined, { from })).status).toBe(204);
	await call(review, "POST", comment, { from });

	let overview = await ask<Overview>("/api/overview");
	expect(overview.projects[0]?.connectedAt).not.toBeNull();
	const [received] = overview.comments;
	expect(received).toMatchObject({ projectId: site.id, page: "/contato", number: 1 });

	const path = `/api/projects/${site.id}/comments/${received?.id}`;
	await ask(`${path}/replies`, "POST", { text: "Feito.", author: "Outra pessoa" });
	await ask(path, "PATCH", { resolved: true });
	overview = await ask<Overview>("/api/overview");
	expect(overview.comments[0]?.messages.at(-1)).toMatchObject({
		author: "Victor",
		text: "Feito.",
	});
	expect(overview.comments[0]?.resolvedAt).not.toBeNull();

	// O comentário só existe dentro do projeto dele.
	const wrong = `/api/projects/${other.id}/comments/${received?.id}`;
	expect((await call(wrong, "PATCH", { resolved: false }, { cookie })).status).toBe(404);
	expect((await call(`/__macchiato/api/${site.id}/comments`)).status).toBe(404);
});

test("endereço que não é de site não vira projeto", async () => {
	const cookie = cookieOf(await create());
	for (const url of ["javascript:alert(1)", "padaria", "ftp://padaria.com"]) {
		const response = await call("/api/projects", "POST", { name: "x", url }, { cookie });
		expect(response.status, url).toBe(400);
	}
});

test("a leitura avança por conversa ou no geral, nunca volta, e fica guardada", async () => {
	const cookie = cookieOf(await create());
	const commentId = "7238f08a-2b66-4c86-a56c-34027ea1049a";
	const mark = async (body: unknown) => {
		const response = await call("/api/seen", "POST", body, { cookie });
		return response.ok ? await response.json() : response.status;
	};
	const [early, middle, late] = [1, 2, 3].map((day) => `2026-01-0${day}T12:00:00.000Z`);
	expect(await mark({ until: middle, commentId })).toEqual({
		all: "",
		comments: { [commentId]: middle },
	});
	expect(await mark({ until: early, commentId })).toMatchObject({
		comments: { [commentId]: middle },
	});
	expect(await mark({ until: late })).toEqual({ all: late, comments: {} });
	expect(await mark({ until: early })).toMatchObject({ all: late });
	expect(await mark({ until: "amanhã" })).toBe(400);

	server.removeAllListeners("request");
	server.on("request", open());
	const { seen }: Overview = await (
		await call("/api/overview", "GET", undefined, { cookie })
	).json();
	expect(seen).toEqual({ all: late, comments: {} });
});

/** Conta criada, um projeto e o caminho dos comentários que o widget usa. */
async function withProject() {
	const cookie = cookieOf(await create());
	const details = { name: "Padaria", url: "https://padaria.com" };
	const project: Project = await (
		await call("/api/projects", "POST", details, { cookie })
	).json();
	const overview = async (): Promise<Overview> =>
		(await call("/api/overview", "GET", undefined, { cookie })).json();
	return { cookie, project, overview, review: `/__macchiato/api/${project.key}/comments` };
}

test("senha errada de um estranho não tranca quem chega de outro endereço", async () => {
	await create();
	for (let turn = 0; turn < 11; turn++) {
		await call("/api/login", "POST", { password: "chute" }, { address: "9.9.9.9" });
	}
	const login = (address: string) =>
		call("/api/login", "POST", { password: PASSWORD }, { address });
	expect((await login("9.9.9.9")).status).toBe(429);
	expect((await login("1.1.1.1")).status).toBe(200);
});

test("só a resposta do painel leva a marca, mesmo que alguém assine com o nome da conta", async () => {
	const { cookie, project, overview, review } = await withProject();
	const created: Comment = await (await call(review, "POST", comment)).json();
	const forged = { author: "Victor", text: "Aprovado.", fromPanel: true };
	await call(`${review}/${created.id}/replies`, "POST", forged);
	const path = `/api/projects/${project.id}/comments/${created.id}/replies`;
	await call(path, "POST", { text: "Não fui eu." }, { cookie });
	const [found] = (await overview()).comments;
	expect(found?.messages.map(({ author, fromPanel }) => [author, fromPanel])).toEqual([
		["Samira", false],
		["Victor", false],
		["Victor", true],
	]);
});

test("link novo entra no lugar do antigo, que para na hora, e os comentários ficam", async () => {
	const { cookie, project, overview, review } = await withProject();
	await call(review, "POST", comment);
	const renew = `/api/projects/${project.id}/key`;
	expect((await call(renew, "POST", {})).status).toBe(401);
	const renewed: Project = await (await call(renew, "POST", {}, { cookie })).json();
	expect(renewed).toMatchObject({ id: project.id, name: "Padaria" });
	expect(renewed.key).not.toBe(project.key);
	expect((await call(review)).status).toBe(404);
	expect((await call(review, "POST", comment)).status).toBe(404);
	const listed = await call(`/__macchiato/api/${renewed.key}/comments`);
	expect(await listed.json()).toHaveLength(1);
	expect((await overview()).projects[0]?.key).toBe(renewed.key);
});

test("rajada pelo link é barrada, sem atrapalhar outra pessoa nem o painel", async () => {
	const { cookie, project, overview, review } = await withProject();
	const flood = await Promise.all(
		Array.from({ length: 35 }, () => call(review, "POST", comment, { address: "9.9.9.9" })),
	);
	expect(flood.filter(({ status }) => status === 429)).toHaveLength(5);
	expect((await call(review, "POST", comment, { address: "1.1.1.1" })).status).toBe(200);
	const [found] = (await overview()).comments;
	const path = `/api/projects/${project.id}/comments/${found?.id}`;
	expect((await call(path, "PATCH", { resolved: true }, { cookie })).status).toBe(200);
});

test("projeto e conversa têm tamanho máximo para quem usa o link", async () => {
	const { cookie, project, review } = await withProject();
	const created: Comment = await (await call(review, "POST", comment)).json();
	const [message] = created.messages;
	const long = { ...created, messages: Array.from({ length: 200 }, () => message) };
	writeFileSync(
		join(folder, "comments", `${project.id}.json`),
		JSON.stringify([long, ...Array.from({ length: 1999 }, () => ({ ...created, id: "x" }))]),
	);
	server.removeAllListeners("request");
	server.on("request", open());
	expect((await call(review, "POST", comment)).status).toBe(409);
	const reply = { author: "Samira", text: "Mais uma" };
	expect((await call(`${review}/${created.id}/replies`, "POST", reply)).status).toBe(409);
	const own = `/api/projects/${project.id}/comments/${created.id}/replies`;
	expect((await call(own, "POST", { text: "A minha entra." }, { cookie })).status).toBe(200);
});

test("o que não foi gravado também não aparece", async () => {
	const { cookie, project, overview, review } = await withProject();
	const created: Comment = await (await call(review, "POST", comment)).json();
	const before = await overview();
	const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
	chmodSync(join(folder, "comments"), 0o500);
	chmodSync(folder, 0o500);
	try {
		const path = `/api/projects/${project.id}`;
		const statuses = [
			await call(review, "POST", comment),
			await call(`${review}/${created.id}/replies`, "POST", { author: "Ana", text: "Oi" }),
			await call(`${review}/${created.id}`, "PATCH", { resolved: true }),
			await call("/api/projects", "POST", { name: "B", url: "https://b.com" }, { cookie }),
			await call(path, "PATCH", { name: "C", url: "https://c.com" }, { cookie }),
			await call(`${path}/key`, "POST", {}, { cookie }),
			await call("/api/seen", "POST", { until: new Date().toISOString() }, { cookie }),
		].map(({ status }) => status);
		expect(statuses).toEqual(statuses.map(() => 500));
		expect(await overview()).toEqual(before);
	} finally {
		chmodSync(folder, 0o700);
		chmodSync(join(folder, "comments"), 0o700);
		quiet.mockRestore();
	}
});

test("a página já chega com o tema escolhido, e só com um que existe", async () => {
	const themeWith = async (cookie: string) =>
		/<html lang="pt-BR" data-theme="([^"]*)"/.exec(
			await (await call("/", "GET", undefined, { cookie })).text(),
		)?.[1];
	expect(await themeWith("macchiato-tema=dark")).toBe("dark");
	expect(await themeWith("a=b; macchiato-tema=light")).toBe("light");
	expect(await themeWith("macchiato-tema=system")).toBe("system");
	expect(await themeWith('macchiato-tema="><script>')).toBe("system");
});

test("só vale o estilo do arquivo e o que leva o nonce daquela resposta", async () => {
	const nonceOf = async () => {
		const response = await call("/", "GET");
		const policy = response.headers.get("content-security-policy") ?? "";
		expect(policy).not.toContain("unsafe-inline");
		const [, allowed] = /style-src 'self' 'nonce-([^']+)'/.exec(policy) ?? [];
		expect(await response.text()).toContain(`<meta name="style-nonce" nonce="${allowed}" />`);
		return allowed;
	};
	expect(await nonceOf()).not.toBe(await nonceOf());
});

test("conexões abertas têm limite por pessoa e por projeto, e fechar uma libera o lugar", async () => {
	const { cookie, project } = await withProject();
	const events = `/__macchiato/api/${project.key}/events`;
	const listen = (address: string) => call(events, "GET", undefined, { address });
	// Em lotes: o macOS derruba a conexão quando mais de 128 chegam no mesmo instante.
	const many = async (count: number, address: (turn: number) => string) => {
		const responses: Response[] = [];
		while (responses.length < count) {
			const turns = Math.min(50, count - responses.length);
			const batch = Array.from({ length: turns }, (_, turn) =>
				listen(address(responses.length + turn)),
			);
			responses.push(...(await Promise.all(batch)));
		}
		return responses;
	};

	const own = await many(30, () => "9.9.9.9");
	expect(own.map(({ status }) => status)).toEqual(own.map(() => 200));
	expect((await listen("9.9.9.9")).status).toBe(429);
	expect((await listen("1.1.1.1")).status).toBe(200);
	await own[0]?.body?.cancel();
	await vi.waitFor(async () => expect((await listen("9.9.9.9")).status).toBe(200));

	const crowd = await many(170, (turn) => `10.0.0.${turn}`);
	expect(crowd.filter(({ status }) => status === 429)).toHaveLength(1);
	expect((await call("/api/events", "GET", undefined, { cookie })).status).toBe(200);
});

test("link trocado encerra a conexão de quem já estava com a página aberta", async () => {
	const { cookie, project } = await withProject();
	const listening = await call(`/__macchiato/api/${project.key}/events`);
	let isOpen = true;
	const ended = listening.text().then(
		() => (isOpen = false),
		() => (isOpen = false),
	);
	const path = `/api/projects/${project.id}`;
	await call(path, "PATCH", { name: "Outra", url: "https://padaria.com" }, { cookie });
	await new Promise((done) => setTimeout(done, 50));
	expect(isOpen).toBe(true);
	await call(`${path}/key`, "POST", {}, { cookie });
	await ended;
	expect(isOpen).toBe(false);
});

test("endereço que leva para fora do site não vira comentário", async () => {
	const { review } = await withProject();
	for (const page of ["//outro.com/x", "/\\outro.com", "//", "https://outro.com"]) {
		expect((await call(review, "POST", { ...comment, page })).status, page).toBe(400);
	}
	const page = "/contato.html?p=1#/mapa";
	expect((await call(review, "POST", { ...comment, page })).status).toBe(200);
});

test("resposta do cliente reabre a conversa resolvida; a do painel, não", async () => {
	const { cookie, project, review } = await withProject();
	const created: Comment = await (await call(review, "POST", comment)).json();
	const path = `/api/projects/${project.id}/comments/${created.id}`;
	await call(path, "PATCH", { resolved: true }, { cookie });
	const answered = await call(`${path}/replies`, "POST", { text: "Feito." }, { cookie });
	expect((await answered.json()).resolvedAt).not.toBeNull();
	const reply = { author: "Samira", text: "Ainda não." };
	const reopened = await call(`${review}/${created.id}/replies`, "POST", reply);
	expect((await reopened.json()).resolvedAt).toBeNull();
});

test("só o painel exclui comentário, e o número dos outros não se repete", async () => {
	const { cookie, project, review } = await withProject();
	const add = async (): Promise<Comment> => (await call(review, "POST", comment)).json();
	const [first] = [await add(), await add()];
	const path = `/api/projects/${project.id}/comments/${first.id}`;
	expect((await call(`${review}/${first.id}`, "DELETE")).status).toBe(404);
	expect((await call(path, "DELETE")).status).toBe(401);
	const from = "https://outro.com";
	expect((await call(path, "DELETE", undefined, { cookie, from })).status).toBe(403);
	expect((await call(path, "DELETE", undefined, { cookie })).status).toBe(200);
	expect((await call(path, "DELETE", undefined, { cookie })).status).toBe(404);
	expect((await add()).number).toBe(3);
	const left: Comment[] = await (await call(review)).json();
	expect(left.map(({ number }) => number)).toEqual([2, 3]);
});

test("excluir o projeto apaga o arquivo, e um envio a caminho não o traz de volta", async () => {
	const { cookie, project, overview, review } = await withProject();
	await call(review, "POST", comment);
	const file = join(folder, "comments", `${project.id}.json`);
	expect(existsSync(file)).toBe(true);

	const body = JSON.stringify(comment);
	const late = request(`${origin}${review}`, { method: "POST" });
	const status = new Promise((done) => late.on("response", (found) => done(found.statusCode)));
	late.write(body.slice(0, 10));
	await new Promise((done) => setTimeout(done, 50));
	const path = `/api/projects/${project.id}`;
	expect((await call(path, "DELETE")).status).toBe(401);
	expect((await call(path, "DELETE", undefined, { cookie })).status).toBe(200);
	late.end(body.slice(10));

	expect(await status).toBe(404);
	expect(existsSync(file)).toBe(false);
	expect((await call(review)).status).toBe(404);
	expect(await overview()).toMatchObject({ projects: [], comments: [] });
});

test("arquivo estragado não esconde os outros projetos, não é sobrescrito e volta se consertado", async () => {
	const { cookie, project, overview, review } = await withProject();
	const details = { name: "Outro", url: "https://outro.com" };
	const other: Project = await (await call("/api/projects", "POST", details, { cookie })).json();
	await call(review, "POST", comment);
	await call(`/__macchiato/api/${other.key}/comments`, "POST", comment);
	const file = join(folder, "comments", `${project.id}.json`);
	const good = readFileSync(file, "utf8");
	const quiet = vi.spyOn(console, "error").mockImplementation(() => {});
	for (const bad of ["{", '[{"id":"x"}]']) {
		writeFileSync(file, bad);
		server.removeAllListeners("request");
		server.on("request", open());
		const found = await overview();
		expect(found.unreadable).toEqual([project.id]);
		expect(found.comments.map(({ projectId }) => projectId)).toEqual([other.id]);
		expect((await call(review, "POST", comment)).status).toBe(500);
		expect(readFileSync(file, "utf8")).toBe(bad);
	}
	writeFileSync(file, good);
	expect(await overview()).toMatchObject({ unreadable: [], comments: [{}, {}] });
	quiet.mockRestore();
});

test("rajada de mudanças avisa na hora e depois no máximo uma vez por segundo", async () => {
	const { cookie, review } = await withProject();
	const events = await call("/api/events", "GET", undefined, { cookie });
	let heard = "";
	const reading = (async () => {
		for await (const chunk of events.body ?? []) heard += Buffer.from(chunk).toString();
	})().catch(() => {});
	const count = () => heard.split("data: changed").length - 1;
	await call(review, "POST", comment);
	await vi.waitFor(() => expect(count()).toBe(1), { timeout: 500 });
	for (let turn = 0; turn < 8; turn++) await call(review, "POST", comment);
	expect(count()).toBe(1);
	// A última mudança da rajada nunca fica sem aviso.
	await vi.waitFor(() => expect(count()).toBe(2), { timeout: 2000 });
	server.closeAllConnections();
	await reading;
});

test("lista grande viaja comprimida", async () => {
	const { cookie, review } = await withProject();
	for (let turn = 0; turn < 5; turn++) await call(review, "POST", comment);
	const response = await call("/api/overview", "GET", undefined, { cookie });
	expect(response.headers.get("content-encoding")).toBe("gzip");
	expect((await response.json()).comments).toHaveLength(5);
});
