import { act, render, screen, waitFor, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { api, ApiError, whenExpired } from "../src/api.ts";
import { Panel } from "../src/panel.tsx";
import { Boundary } from "../src/trouble.tsx";
import type { Overview } from "../src/types.ts";
import { comment, ME, overview } from "./fixtures.ts";

let server: Overview;
let changed: () => void;
let user: ReturnType<typeof userEvent.setup>;

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const rows = () =>
	[...document.querySelectorAll('[data-slot="row-title"]')].map((title) => title.textContent);
const heading = () => screen.getByRole("heading", { level: 1 }).textContent;
/** Outra pessoa mexeu: o servidor avisa e o painel busca de novo. */
const arrive = (next: Overview) =>
	act(async () => {
		server = next;
		changed();
	});

async function open(path: string, first: Overview) {
	history.replaceState(null, "", path);
	server = first;
	const view = render(<Panel me={ME} onLeave={() => {}} />);
	await screen.findByRole("heading", { level: 1, hidden: true });
	return view;
}

beforeEach(() => {
	localStorage.clear();
	user = userEvent.setup();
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
	await user.click(screen.getByRole("link", { name: "Padaria, 1 em aberto" }));
	expect(heading()).toBe("Padaria");
	await waitFor(() => expect(rows()).toEqual(["Troca a foto"]));
});

test("abrir a conversa marca só ela como lida", async () => {
	await open("/", two());
	expect(document.title).toBe("(2) Caixa de entrada · Macchiato");
	await user.click(screen.getByRole("link", { name: /Muda o preço/ }));
	await waitFor(() => expect(document.title).toBe("(1) Caixa de entrada · Macchiato"));
	expect(api.markSeen).toHaveBeenCalledExactlyOnceWith("2026-01-01T02:00:00.000Z", "b");
});

test("marcar todas como lidas zera o sininho", async () => {
	await open("/", two());
	await user.click(button("Notificações: 2 não lidas"));
	await user.click(await screen.findByRole("menuitem", { name: "Marcar todas como lidas" }));
	expect(api.markSeen).toHaveBeenCalledExactlyOnceWith("2026-01-01T02:00:00.000Z");
	await user.keyboard("{Escape}");
	expect(await screen.findByRole("button", { name: "Notificações" })).toBeTruthy();
});

test("notificação abre a conversa e fecha a lista", async () => {
	await open("/projetos", two());
	await user.click(button("Notificações: 2 não lidas"));
	await user.click(await screen.findByRole("menuitem", { name: /Bia comentou em/ }));
	expect(location.search).toBe("?c=b");
	await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
	expect(await screen.findByRole("dialog", { name: "Início" })).toBeTruthy();
});

test("resolver fecha a conversa e tira da lista; Desfazer traz de volta", async () => {
	await open("/?c=a", two());
	await user.click(button("Resolver"));
	await waitFor(() => expect(location.search).toBe(""));
	await waitFor(() => expect(rows()).toEqual(["Muda o preço"]));
	await user.click(await screen.findByRole("button", { name: "Desfazer" }));
	expect(api.resolve).toHaveBeenLastCalledWith("padaria", "a", false);
	await waitFor(() => expect(rows()).toEqual(["Muda o preço", "Troca a foto"]));
});

test("mudança que não foi salva avisa e deixa a conversa aberta", async () => {
	await open("/?c=a", two());
	vi.mocked(api.resolve).mockRejectedValue(new Error("sem conexão"));
	await user.click(button("Resolver"));
	expect((await screen.findByRole("alert")).textContent).toContain("A mudança não foi salva");
	expect(location.search).toBe("?c=a");
});

test("mensagem nova avisa na hora; a que já estava e a minha, não", async () => {
	const first = two();
	await open("/", first);
	expect(screen.queryByText(/comentou em|respondeu em/)).toBeNull();

	const mine = comment("a", "padaria", 1, "Ana: Troca a foto", "Victor: Já troco");
	await arrive({ ...first, comments: [mine, ...first.comments.slice(1)] });
	expect(screen.queryByText(/comentou em|respondeu em/)).toBeNull();

	const later = comment("c", "padaria", 3, "Ana: E o telefone");
	await arrive({ ...first, comments: [...first.comments, later] });
	expect(await screen.findByText("Ana comentou em Padaria")).toBeTruthy();
	await user.click(button("Abrir"));
	expect(location.search).toBe("?c=c");
});

test("o menu recolhe no botão e no atalho, e continua assim ao voltar", async () => {
	const isCollapsed = () =>
		document.querySelector('[data-slot="sidebar"]')?.getAttribute("data-state") === "collapsed";
	const view = await open("/", two());
	expect(isCollapsed()).toBe(false);
	const [trigger] = screen.getAllByRole("button", { name: "Abrir ou recolher o menu" });
	if (!trigger) throw new Error("faltou o botão do menu");
	await user.click(trigger);
	expect(isCollapsed()).toBe(true);
	view.unmount();
	await open("/", two());
	expect(isCollapsed()).toBe(true);
	await user.keyboard("{Control>}b{/Control}");
	expect(isCollapsed()).toBe(false);
});

test("projeto sem comentário mostra como instalar até o site responder", async () => {
	const first = two();
	const [padaria, oficina] = first.projects;
	if (!padaria || !oficina) throw new Error("faltou projeto");
	const pending = { ...first, projects: [{ ...padaria, connectedAt: null }, oficina] };
	await open("/projetos/padaria", { ...pending, comments: [] });
	const install = screen.getByRole("region", { name: "Instalar no site" });
	expect(install.textContent).toContain("/__macchiato/widget.js");
	await arrive({ ...first, comments: [] });
	await waitFor(() =>
		expect(screen.queryByRole("region", { name: "Instalar no site" })).toBeNull(),
	);
});

test("resposta atrasada não apaga o comentário que chegou depois dela", async () => {
	const first = overview(comment("a", "padaria", 1, "Ana: Um"));
	await open("/", first);
	const answers: ((value: Overview) => void)[] = [];
	vi.mocked(api.overview).mockImplementation(() => new Promise((done) => answers.push(done)));
	act(() => {
		changed();
		changed();
	});
	await act(async () => answers[1]?.(two()));
	expect(rows()).toHaveLength(2);
	await act(async () => answers[0]?.(first));
	expect(rows()).toHaveLength(2);
});

test("sessão vencida volta para o login, e a resposta começada espera", async () => {
	const onExpired = vi.fn();
	whenExpired(onExpired);
	const view = await open("/?c=a", two());
	const field = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: /resposta/ });
	await user.type(field(), "Já troco a foto.");
	const refuse = vi.spyOn(globalThis, "fetch");
	refuse.mockResolvedValue(new Response("401", { status: 401 }));
	await user.click(button("Responder"));
	await waitFor(() => expect(onExpired).toHaveBeenCalledOnce());

	view.unmount();
	await open("/?c=a", two());
	expect(field().value).toBe("Já troco a foto.");
});

test("endereço que não existe diz isso, em vez de mostrar a caixa de entrada", async () => {
	for (const path of ["/projetos/apagado", "/outra"]) {
		const view = await open(path, two());
		expect(heading()).toBe("Página não encontrada");
		expect(rows()).toEqual([]);
		view.unmount();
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
	await user.click(button("Editar"));
	await user.click(await screen.findByRole("button", { name: "Gerar novo link" }));
	const confirm = within(await screen.findByRole("alertdialog"));
	expect(renew).not.toHaveBeenCalled();
	await user.click(confirm.getByRole("button", { name: "Trocar agora" }));
	expect(renew).toHaveBeenCalledExactlyOnceWith("padaria");
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	const link = screen.getByRole<HTMLAnchorElement>("link", { name: "padaria.com.br" });
	expect(link.href).toContain("revisao=chave-nova");
});

test("o tema se troca só com o teclado, e o menu continua aberto", async () => {
	document.documentElement.dataset.theme = "light";
	await open("/", two());
	button("Victor: tema e sair").focus();
	await user.keyboard("{Enter}");
	await screen.findByRole("menu");
	for (let step = 0; step < 4; step++) {
		if (document.activeElement?.getAttribute("aria-label") === "Escuro") break;
		await user.keyboard("{ArrowDown}");
	}
	await user.keyboard("{Enter}");
	expect(document.documentElement.dataset.theme).toBe("dark");
	expect(document.cookie).toContain("macchiato-tema=dark");
	expect(screen.getByRole("menu")).toBeTruthy();
});

test("copiar o link confirma sem trocar o texto do botão", async () => {
	await open("/projetos/padaria", two());
	const copy = button(/^Copiar link de revisão/);
	const label = () => copy.firstChild?.nextSibling?.textContent;
	expect(label()).toBe("Copiar link de revisão");
	await user.click(copy);
	expect(await navigator.clipboard.readText()).toContain("revisao=");
	expect(within(copy).getByRole("status").textContent).toBe("Copiado");
	expect(label()).toBe("Copiar link de revisão");
});

test("enquanto a resposta vai, o botão avisa que espera, guarda o nome e não envia duas vezes", async () => {
	await open("/?c=a", two());
	const sent = vi.spyOn(api, "reply").mockImplementation(() => new Promise(() => {}));
	await user.type(screen.getByRole("textbox", { name: /resposta/ }), "Já troco.");
	await user.click(button("Responder"));
	expect(button("Responder").getAttribute("aria-busy")).toBe("true");
	await user.click(button("Responder"));
	expect(sent).toHaveBeenCalledOnce();
});

test("trocar de página pelo menu funciona onde o scrollTo devolve uma promessa", async () => {
	// O Chrome devolve; o happy-dom, não. Devolvida pelo efeito, ela derruba a tela inteira.
	vi.spyOn(window, "scrollTo").mockImplementation(() => Promise.resolve());
	await open("/", two());
	await user.click(screen.getByRole("link", { name: "Projetos" }));
	await user.click(screen.getByRole("link", { name: "Padaria, 1 em aberto" }));
	expect(heading()).toBe("Padaria");
});

test("depois de confirmar a troca do link, a janela espera a resposta em vez de fingir que cancelou", async () => {
	await open("/projetos/padaria", two());
	vi.spyOn(api, "renewLink").mockImplementation(() => new Promise(() => {}));
	await user.click(button("Editar"));
	await user.click(await screen.findByRole("button", { name: "Gerar novo link" }));
	await user.click(button("Trocar agora"));
	expect(button("Manter o atual")).toHaveProperty("disabled", true);
	await user.keyboard("{Escape}");
	expect(screen.getByRole("alertdialog")).toBeTruthy();
});

test("a janela do projeto espera a criação, e fecha à vontade se ela falhar", async () => {
	await open("/", two());
	let fail = () => {};
	vi.spyOn(api, "addProject").mockImplementation(
		() => new Promise((_, reject) => (fail = () => reject(new Error("sem conexão")))),
	);
	await user.click(button("Novo projeto"));
	await user.type(screen.getByLabelText("Nome"), "Loja");
	await user.type(screen.getByLabelText("Endereço do site"), "loja.com.br");
	await user.click(button("Criar projeto"));
	expect(button("Cancelar")).toHaveProperty("disabled", true);
	await user.keyboard("{Escape}");
	expect(screen.getByRole("dialog")).toBeTruthy();
	await act(async () => fail());
	expect(screen.getByRole("alert").textContent).toContain("Não foi possível salvar");
	await user.keyboard("{Escape}");
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

test("endereço recusado é apontado no próprio campo, até a pessoa mexer nele", async () => {
	await open("/", two());
	vi.spyOn(api, "addProject").mockRejectedValue(new ApiError(400));
	await user.click(button("Novo projeto"));
	await user.type(screen.getByLabelText("Nome"), "Loja");
	const address = screen.getByLabelText("Endereço do site");
	await user.type(address, "loja com br");
	await user.click(button("Criar projeto"));
	const alert = await screen.findByRole("alert");
	expect(alert.textContent).toBe("Confira o endereço. Exemplo: padaria.com.br");
	expect(address.getAttribute("aria-invalid")).toBe("true");
	expect(address.getAttribute("aria-describedby")).toBe(alert.id);
	expect(document.activeElement).toBe(address);
	await user.type(address, "x");
	expect(screen.queryByRole("alert")).toBeNull();
	expect(address.getAttribute("aria-invalid")).toBe("false");
});

test("se os dados não chegam, o painel avisa e deixa tentar de novo", async () => {
	history.replaceState(null, "", "/");
	server = two();
	vi.mocked(api.overview).mockRejectedValueOnce(new Error("500"));
	render(<Panel me={ME} onLeave={() => {}} />);
	expect((await screen.findByRole("alert")).textContent).toContain("não carregou");
	await user.click(button("Tentar de novo"));
	await waitFor(() => expect(rows()).toHaveLength(2));
	expect(screen.queryByRole("alert")).toBeNull();
});

test("falha ao atualizar não tira da tela o que já estava nela", async () => {
	await open("/", two());
	vi.mocked(api.overview).mockRejectedValueOnce(new Error("sem conexão"));
	await act(async () => changed());
	expect(rows()).toHaveLength(2);
	expect(screen.queryByRole("alert")).toBeNull();
});

test("erro ao desenhar a tela vira uma mensagem com saída, não uma página em branco", () => {
	vi.spyOn(console, "error").mockImplementation(() => {});
	const Broken = () => {
		throw new Error("quebrou");
	};
	render(
		<Boundary>
			<Broken />
		</Boundary>,
	);
	expect(screen.getByRole("alert").textContent).toContain("Algo deu errado");
	expect(button("Recarregar")).toBeTruthy();
	expect(screen.getByRole("link", { name: "Ir para o início" }).getAttribute("href")).toBe("/");
});

test("sair sem conexão avisa que continua dentro", async () => {
	await open("/", two());
	vi.spyOn(api, "logout").mockRejectedValue(new Error("sem conexão"));
	await user.click(button("Victor: tema e sair"));
	await user.click(await screen.findByRole("menuitem", { name: "Sair" }));
	expect(await screen.findByText("Não foi possível sair. Confira a conexão.")).toBeTruthy();
});

test("ao fechar a conversa, o teclado volta à linha dela, ou à página se a linha saiu", async () => {
	await open("/", two());
	const row = () => screen.getByRole("link", { name: /Muda o preço/ });
	await user.click(row());
	await screen.findByRole("dialog");
	await user.keyboard("{Escape}");
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	expect(document.activeElement).toBe(row());

	await user.click(row());
	await user.click(await screen.findByRole("button", { name: "Resolver" }));
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	expect(document.activeElement).toBe(screen.getByRole("main"));
});

test("o título da aba diz em que tela a pessoa está", async () => {
	await open("/projetos", overview());
	expect(document.title).toBe("Projetos · Macchiato");
	await user.click(screen.getByRole("link", { name: "Caixa de entrada" }));
	expect(document.title).toBe("Caixa de entrada · Macchiato");
});

test("excluir comentário pede confirmação, some da tela e fecha a conversa", async () => {
	const first = two();
	await open("/?c=a", first);
	const remove = vi.spyOn(api, "removeComment").mockRejectedValueOnce(new Error("sem conexão"));
	await user.click(button("Excluir comentário"));
	expect(remove).not.toHaveBeenCalled();
	await user.click(button("Excluir de vez"));
	expect((await screen.findByRole("alert")).textContent).toContain("Não foi possível excluir");
	remove.mockResolvedValue({ id: "a" });
	await user.click(button("Excluir de vez"));
	expect(remove).toHaveBeenLastCalledWith("padaria", "a");
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	expect(location.search).toBe("");
	expect(rows()).toEqual(["Muda o preço"]);
});

test("excluir projeto leva os comentários dele e volta para a lista de projetos", async () => {
	await open("/projetos/padaria", two());
	const remove = vi.spyOn(api, "removeProject").mockResolvedValue({ id: "padaria" });
	await user.click(button("Editar"));
	await user.click(await screen.findByRole("button", { name: "Excluir" }));
	expect(remove).not.toHaveBeenCalled();
	await user.click(button("Excluir de vez"));
	expect(remove).toHaveBeenCalledExactlyOnceWith("padaria");
	await waitFor(() => expect(heading()).toBe("Projetos"));
	await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
	expect(screen.queryByRole("link", { name: /Padaria/ })).toBeNull();
	await user.click(screen.getByRole("link", { name: /^Caixa de entrada/ }));
	await waitFor(() => expect(rows()).toEqual(["Muda o preço"]));
});

test("arquivo estragado aparece como aviso no projeto dele, e os outros seguem", async () => {
	const all = { ...overview(comment("b", "oficina", 2, "Bia: Oi")), unreadable: ["padaria"] };
	const view = await open("/", all);
	expect(screen.getByRole("alert").textContent).toContain("comments/padaria.json");
	expect(rows()).toEqual(["Oi"]);
	view.unmount();
	await open("/projetos/oficina", all);
	expect(screen.queryByRole("alert")).toBeNull();
});
