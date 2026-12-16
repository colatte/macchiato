import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { api, whenExpired } from "../src/api.ts";
import { Panel } from "../src/panel.tsx";
import type { Overview } from "../src/types.ts";
import { comment, ME, overview } from "./fixtures.ts";

let root: HTMLElement;
let server: Overview;
let changed: () => void;

const get = <T extends HTMLElement>(selector: string) => {
	const element = root.querySelector<T>(selector);
	if (!element) throw new Error(`não achei ${selector}`);
	return element;
};
/** Faz e espera as respostas do servidor de mentira chegarem à tela. */
const settle = (change: () => void) =>
	act(async () => {
		change();
		await new Promise((done) => setTimeout(done));
	});
const click = (selector: string) => settle(() => get(selector).click());
const rows = () =>
	[...root.querySelectorAll(".slot:not([data-leaving]) > .collapse .row-text b")].map(
		(title) => title.textContent,
	);
/** Outra pessoa mexeu: o servidor avisa e o painel busca de novo. */
const arrive = (next: Overview) =>
	settle(() => {
		server = next;
		changed();
	});

async function open(path: string, first: Overview) {
	history.replaceState(null, "", path);
	server = first;
	await settle(() => render(<Panel me={ME} onLeave={() => {}} />, root));
}

beforeEach(() => {
	localStorage.clear();
	root = document.createElement("div");
	document.body.append(root);
	vi.spyOn(api, "overview").mockImplementation(async () => server);
	vi.spyOn(api, "watch").mockImplementation((onChange) => {
		changed = onChange;
		return () => {};
	});
	vi.spyOn(api, "markSeen").mockImplementation(async (until, id) => ({
		all: id ? server.seen.all : until,
		comments: id ? { ...server.seen.comments, [id]: until } : {},
	}));
	vi.spyOn(api, "resolve").mockImplementation(async (_, id, resolved) => {
		const found = server.comments.find((one) => one.id === id);
		if (!found) throw new Error("não existe");
		return { ...found, resolvedAt: resolved ? "2026-01-02T00:00:00.000Z" : null };
	});
});

afterEach(() => {
	act(() => render(null, root));
	root.remove();
	vi.restoreAllMocks();
});

const two = () =>
	overview(
		comment("a", "padaria", 1, "Ana: Troca a foto"),
		comment("b", "oficina", 2, "Bia: Muda o preço"),
	);

test("a caixa junta todos os sites, e a página do projeto mostra só os dele", async () => {
	await open("/", two());
	expect(rows()).toEqual(["Muda o preço", "Troca a foto"]);
	await click('.nav[href="/projetos/padaria"]');
	expect(get("h1").textContent).toBe("Padaria");
	expect(rows()).toEqual(["Troca a foto"]);
});

test("abrir a conversa marca só ela como lida", async () => {
	await open("/", two());
	expect(document.title).toBe("(2) Macchiato");
	await click('.row[href="/?c=b"]');
	// A marca sai depois que a conversa aparece, e volta noutra resposta.
	await settle(() => {});
	expect(api.markSeen).toHaveBeenCalledExactlyOnceWith("2026-01-01T02:00:00.000Z", "b");
	expect(document.title).toBe("(1) Macchiato");
});

test("marcar todas como lidas zera o sininho", async () => {
	await open("/", two());
	await click(".notices .text-button");
	expect(api.markSeen).toHaveBeenCalledExactlyOnceWith("2026-01-01T02:00:00.000Z");
	expect(root.querySelector(".bell-count")).toBeNull();
});

test("resolver fecha a conversa e tira da lista; Desfazer traz de volta", async () => {
	await open("/?c=a", two());
	await click(".sheet .resolve");
	expect(location.search).toBe("");
	expect(rows()).toEqual(["Muda o preço"]);
	await click(".toast .button");
	expect(api.resolve).toHaveBeenLastCalledWith("padaria", "a", false);
	expect(rows()).toEqual(["Muda o preço", "Troca a foto"]);
});

test("mensagem nova avisa na hora; a que já estava e a minha, não", async () => {
	const first = two();
	await open("/", first);
	expect(root.querySelector(".toast")).toBeNull();

	const mine = comment("a", "padaria", 1, "Ana: Troca a foto", "Victor: Já troco");
	await arrive({ ...first, comments: [mine, ...first.comments.slice(1)] });
	expect(root.querySelector(".toast")).toBeNull();

	const later = comment("c", "padaria", 3, "Ana: E o telefone");
	await arrive({ ...first, comments: [...first.comments, later] });
	expect(get(".toast p").textContent).toBe("Ana comentou em PadariaE o telefone");
	await click(".toast .button");
	expect(location.search).toBe("?c=c");
});

test("o menu recolhe no botão e no atalho, e continua assim ao voltar", async () => {
	await open("/", two());
	const isCollapsed = () => get(".side").dataset.collapsed === "true";
	await click(".top .icon");
	expect(isCollapsed()).toBe(true);
	act(() => render(null, root));
	await open("/", two());
	expect(isCollapsed()).toBe(true);
	await act(
		async () => void dispatchEvent(new KeyboardEvent("keydown", { key: "b", ctrlKey: true })),
	);
	expect(isCollapsed()).toBe(false);
});

test("projeto sem comentário mostra como instalar até o site responder", async () => {
	const first = two();
	const [padaria, oficina] = first.projects;
	if (!padaria || !oficina) throw new Error("faltou projeto");
	const pending = { ...first, projects: [{ ...padaria, connectedAt: null }, oficina] };
	await open("/projetos/padaria", { ...pending, comments: [] });
	expect(get(".install code").textContent).toBeTruthy();
	expect(get(".snippet code").textContent).toContain("/__macchiato/widget.js");
	await arrive({ ...first, comments: [] });
	expect(root.querySelector(".slot:not([data-leaving]) > .collapse .install")).toBeNull();
});

test("resposta atrasada não apaga o comentário que chegou depois dela", async () => {
	const first = overview(comment("a", "padaria", 1, "Ana: Um"));
	await open("/", first);
	const answers: ((value: Overview) => void)[] = [];
	vi.mocked(api.overview).mockImplementation(() => new Promise((done) => answers.push(done)));
	await settle(() => {
		changed();
		changed();
	});
	await settle(() => answers[1]?.(two()));
	expect(rows()).toHaveLength(2);
	await settle(() => answers[0]?.(first));
	expect(rows()).toHaveLength(2);
});

test("sessão vencida volta para o login, e a resposta começada espera", async () => {
	const onExpired = vi.fn();
	whenExpired(onExpired);
	await open("/?c=a", two());
	const field = () => get<HTMLTextAreaElement>(".sheet textarea");
	await settle(() => {
		field().value = "Já troco a foto.";
		field().dispatchEvent(new Event("input", { bubbles: true }));
	});
	const refuse = vi.spyOn(globalThis, "fetch");
	refuse.mockResolvedValue(new Response("401", { status: 401 }));
	await click(".sheet .primary");
	expect(onExpired).toHaveBeenCalledOnce();

	await settle(() => render(null, root));
	await open("/?c=a", two());
	expect(field().value).toBe("Já troco a foto.");
});

test("endereço que não existe diz isso, em vez de mostrar a caixa de entrada", async () => {
	for (const path of ["/projetos/apagado", "/outra"]) {
		await open(path, two());
		expect(get("h1").textContent).toBe("Página não encontrada");
		expect(rows()).toEqual([]);
		await settle(() => render(null, root));
	}
});

test("gerar novo link pede confirmação e troca o link da tela", async () => {
	const first = two();
	await open("/projetos/padaria", first);
	const renew = vi.spyOn(api, "renewLink").mockImplementation(async () => {
		const [padaria, ...others] = first.projects;
		if (!padaria) throw new Error("faltou projeto");
		const renewed = { ...padaria, key: "chave-nova" };
		server = { ...first, projects: [renewed, ...others] };
		return renewed;
	});
	await click(".actions .button");
	await click(".renew .button");
	expect(renew).not.toHaveBeenCalled();
	await click(".renew .danger");
	expect(renew).toHaveBeenCalledExactlyOnceWith("padaria");
	expect(get<HTMLAnchorElement>(".title a").href).toContain("revisao=chave-nova");
});
