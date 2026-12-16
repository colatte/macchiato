import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { createApi, type Api } from "../src/api.ts";
import type { Comment, NewComment } from "../src/types.ts";
import { App } from "../src/ui/app.tsx";
import { LIST_WIDTH } from "../src/ui/list.tsx";
import { Panel } from "../src/ui/panel.tsx";
import { Presence } from "../src/ui/presence.tsx";

let root: HTMLElement;
let narrow: { matches: boolean; listeners: Set<() => void> };

const comment = (number: number): Comment => ({
	id: `c${number}`,
	number,
	page: "/",
	pageTitle: "Início",
	anchor: {
		tag: "p",
		id: "",
		path: ["p:1"],
		text: "Sumiu",
		label: "",
		ref: "",
		heading: "",
		neighbors: [],
		x: 0.5,
		y: 0.5,
		word: null,
	},
	device: { width: 1, height: 1, pixelRatio: 1, touch: false, userAgent: "" },
	resolvedAt: null,
	messages: [
		{
			id: "m",
			author: "Samira",
			text: "Oi",
			createdAt: "2026-01-01T12:00:00Z",
			fromPanel: false,
		},
	],
});

const get = <T extends HTMLElement>(selector: string, index = 0) => {
	const element = root.querySelectorAll<T>(selector)[index];
	if (!element) throw new Error(`não achei ${selector} [${index}]`);
	return element;
};
const click = (selector: string, index = 0) => act(() => get(selector, index).click());
const type = (text: string) =>
	act(() => {
		const field = get<HTMLTextAreaElement>("textarea");
		field.value = text;
		field.dispatchEvent(new Event("input", { bubbles: true }));
	});
const escape = (selector: string) =>
	act(() => {
		get(selector).dispatchEvent(
			new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }),
		);
	});

async function open(api: Partial<Api> = {}, comments = [comment(1), comment(2)]) {
	const fake = { list: async () => comments, watch: () => () => {}, ...api } as Api;
	await act(() => render(<App api={fake} host={root} initial={comments} />, root));
}

async function openThread(index: number) {
	if (!root.querySelector(".list")) await click('[aria-label^="Ver comentários"]');
	await click(".summary", index);
}

beforeEach(() => {
	localStorage.clear();
	sessionStorage.clear();
	narrow = { matches: false, listeners: new Set() };
	vi.stubGlobal("matchMedia", (query: string) => ({
		get matches() {
			return query.includes("max-width") && narrow.matches;
		},
		addEventListener: (_: string, listener: () => void) => narrow.listeners.add(listener),
		removeEventListener: (_: string, listener: () => void) => narrow.listeners.delete(listener),
	}));
	root = document.createElement("div");
	document.documentElement.append(root);
});

afterEach(() => {
	act(() => render(null, root));
	root.remove();
	document.body.innerHTML = "";
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

test("girar o celular não apaga o que estava sendo escrito", async () => {
	// Vindo de outra página, a conversa abre no balão.
	sessionStorage.setItem("macchiato:open", "c1");
	await open();
	await act(() => new Promise((done) => setTimeout(done, 50)));
	expect(root.querySelector(".popover")).not.toBeNull();
	await type("Resposta pela metade");
	await act(() => {
		narrow.matches = true;
		for (const listener of narrow.listeners) listener();
	});
	expect(root.querySelector(".sheet")).not.toBeNull();
	expect(get<HTMLTextAreaElement>("textarea").value).toBe("Resposta pela metade");
});

test("resolver em rede lenta não fecha a conversa aberta depois", async () => {
	let finish: (changed: Comment) => void = () => {};
	await open({ resolve: () => new Promise<Comment>((done) => (finish = done)) });
	await openThread(0);
	await click(".resolve");
	await openThread(1);
	await type("Outra resposta");
	await act(async () => finish({ ...comment(1), resolvedAt: "2026-01-02T12:00:00Z" }));
	expect(get('.card[data-open="true"] .number').textContent).toBe("2");
	expect(get<HTMLTextAreaElement>("textarea").value).toBe("Outra resposta");
});

test("erro ao resolver não aparece na conversa errada", async () => {
	let fail = () => {};
	await open({ resolve: () => new Promise<Comment>((_, reject) => (fail = () => reject())) });
	await openThread(0);
	await click(".resolve");
	await openThread(1);
	await act(async () => fail());
	expect(root.querySelector(".failure")).toBeNull();
});

test("Esc fecha a conversa vazia, mas nunca joga texto fora", async () => {
	await open();
	await openThread(0);
	await type("Texto escrito");
	await escape("textarea");
	await escape(".field input");
	await escape(".resolve");
	expect(get<HTMLTextAreaElement>("textarea").value).toBe("Texto escrito");
	await type("");
	await escape(".field input");
	expect(root.querySelector("textarea")).toBeNull();
});

test("resposta começada continua lá depois de abrir outro cartão", async () => {
	await open();
	await openThread(0);
	await type("Começo da resposta");
	await openThread(1);
	expect(get<HTMLTextAreaElement>("textarea").value).toBe("");
	await openThread(0);
	expect(get<HTMLTextAreaElement>("textarea").value).toBe("Começo da resposta");
});

test("comentário resolvido sai da lista de abertos e vai para os resolvidos", async () => {
	await open({ resolve: async () => ({ ...comment(1), resolvedAt: "2026-01-02T12:00:00Z" }) });
	await openThread(0);
	await click(".resolve");
	await act(() => new Promise((done) => setTimeout(done, 0)));
	expect(root.querySelectorAll(".card").length).toBe(1);
	await click(".tabs button", 1);
	expect(get(".card .number").textContent).toBe("1");
});

test("o que sai fica na tela, no mesmo lugar e sem receber toque, até a animação acabar", async () => {
	let finish = () => {};
	const finished = new Promise<void>((done) => (finish = done));
	const item = (key: string) => <p key={key}>{key}</p>;
	const draw = (keys: string[]) => act(() => render(<Presence>{keys.map(item)}</Presence>, root));
	const texts = () => [...root.querySelectorAll("p")].map((one) => one.textContent);
	await draw(["a", "b", "c"]);
	for (const one of root.querySelectorAll("p")) {
		one.getAnimations = () => [{ finished }] as unknown as Animation[];
	}
	await draw(["a", "c"]);
	expect(texts()).toEqual(["a", "b", "c"]);
	expect(get("[data-leaving] p").textContent).toBe("b");
	expect(get("[data-leaving]").hasAttribute("inert")).toBe(true);
	await act(async () => {
		finish();
		await finished;
		await new Promise((done) => setTimeout(done, 0));
	});
	expect(texts()).toEqual(["a", "c"]);
});

test("a barra levada até o topo continua no topo ao reabrir", async () => {
	localStorage.setItem("macchiato:rail", "left 0.000");
	await open();
	expect(get(".rail").style.getPropertyValue("--y")).toBe("0");
});

test("a gaveta rola a página até o pin, mas não por um ponto fixo na tela", async () => {
	let scrolled = 0;
	vi.spyOn(window, "scrollY", "get").mockImplementation(() => scrolled);
	vi.spyOn(window, "scrollBy").mockImplementation(((by: ScrollToOptions) => {
		scrolled += by.top ?? 0;
	}) as typeof window.scrollBy);
	vi.spyOn(window, "scrollTo").mockImplementation(((to: ScrollToOptions) => {
		scrolled = to.top ?? 0;
	}) as typeof window.scrollTo);
	const bottom = window.innerHeight - 20;
	const sheet = (key: string, locate: () => { x: number; y: number }) =>
		act(() =>
			render(
				<Panel key={key} label="x" compact locate={locate} spotKey="" host={root}>
					oi
				</Panel>,
				root,
			),
		);
	vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(200);

	await sheet("texto", () => ({ x: 0, y: bottom - scrolled }));
	expect(scrolled).toBeGreaterThan(0);

	scrolled = 150;
	await sheet("fixo", () => ({ x: 0, y: bottom }));
	expect(scrolled).toBe(150);
});

/** Põe na página o ponto dos comentários, numa posição que o happy-dom não calcula sozinho. */
async function withPointAt(x: number) {
	document.body.innerHTML = "<p>Sumiu</p>";
	const point = document.querySelector("p") as HTMLElement;
	point.getBoundingClientRect = () => new DOMRect(x, 300, 10, 10);
	point.checkVisibility = () => true;
	await act(() => new Promise((done) => setTimeout(done, 50)));
	return point;
}

test("a conversa abre no cartão, ou no balão quando a lista cobriria o ponto", async () => {
	await open();
	await withPointAt(100);
	await openThread(0);
	expect(root.querySelector('.card[data-open="true"]')).not.toBeNull();
	await withPointAt(innerWidth - LIST_WIDTH + 20);
	await openThread(1);
	expect(root.querySelector(".popover")).not.toBeNull();
	expect(root.querySelector(".list")).toBeNull();
});

test("outro pin não descarta o comentário novo que já tem texto", async () => {
	await open();
	const point = await withPointAt(100);
	document.elementsFromPoint = () => [point];
	await click('[aria-label="Comentar"]');
	await act(() => {
		for (const type of ["pointerdown", "pointerup"])
			point.dispatchEvent(new PointerEvent(type, { bubbles: true, isPrimary: true }));
	});
	await type("Comentário novo");
	await click(".pin:not(.draft)");
	expect(get("[role=dialog]").getAttribute("aria-label")).toBe("Novo comentário");
	expect(get<HTMLTextAreaElement>("textarea").value).toBe("Comentário novo");
	await type("");
	await click(".pin:not(.draft)");
	expect(get(".slot:not([data-leaving]) > [role=dialog]").getAttribute("aria-label")).toBe(
		"Comentário 1",
	);
});

test("cartão aberto não some quando outra pessoa resolve, e sai ao fechar", async () => {
	let warn = () => {};
	let comments = [comment(1), comment(2)];
	await open({
		list: async () => comments,
		watch: (onChange) => {
			warn = onChange;
			return () => {};
		},
	});
	await openThread(0);
	await type("Respondendo agora");
	comments = [{ ...comment(1), resolvedAt: "2026-01-02T12:00:00Z" }, comment(2)];
	await act(async () => warn());
	expect(get<HTMLTextAreaElement>("textarea").value).toBe("Respondendo agora");
	expect(get(".resolve").textContent).toContain("Reabrir");
	await click(".summary");
	expect(root.querySelectorAll(".card").length).toBe(1);
	await openThread(0);
	await click(".tabs button", 1);
	expect(root.querySelectorAll(".card").length).toBe(1);
	expect(get(".card .number").textContent).toBe("1");
});

test("pelo teclado o foco entra na lista, volta ao cartão e depois à barra", async () => {
	await open();
	await click('[aria-label^="Ver comentários"]');
	expect(document.activeElement).toBe(get(".list"));
	await openThread(1);
	get("textarea").focus();
	await escape("textarea");
	expect(document.activeElement).toBe(get(".summary", 1));
	await click('.list [aria-label="Fechar"]');
	expect(document.activeElement).toBe(get('[aria-label="Comentar"]'));
});

test("o aparelho é o que a pessoa usou, não a largura da janela", async () => {
	const from = (number: number, width: number, userAgent: string, touch = true) => ({
		...comment(number),
		device: { width, height: 400, pixelRatio: 1, touch, userAgent },
	});
	const comments = [
		from(1, 844, "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148"),
		from(2, 412, "Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140 Mobile Safari/537.36"),
		from(3, 800, "Mozilla/5.0 (Linux; Android 15; SM-X710) Chrome/140 Safari/537.36"),
		from(
			4,
			1180,
			"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15",
		),
		from(
			5,
			500,
			"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/140 Safari/537.36",
			false,
		),
	];
	await open({}, comments);
	await click('[aria-label^="Ver comentários"]');
	const devices = [...root.querySelectorAll(".details")].map((one) => one.textContent);
	expect(devices.map((text) => text?.match(/Celular|Tablet|Computador/)?.[0])).toEqual([
		"Celular",
		"Celular",
		"Tablet",
		"Tablet",
		"Computador",
	]);
});

test("a aba da lista segue a conversa que o pin abre", async () => {
	const comments = [comment(1), { ...comment(2), resolvedAt: "2026-01-02T12:00:00Z" }];
	await open({}, comments);
	await withPointAt(100);
	const pin = '[aria-label^="Comentário 1:"]';
	const openNumber = () => root.querySelector('.card[data-open="true"] .number')?.textContent;
	await click('[aria-label^="Ver comentários"]');
	await click(".tabs button", 1);
	expect(get(".card .number").textContent).toBe("2");
	await click(pin);
	expect(openNumber()).toBe("1");
	expect(get(".tabs button", 0).getAttribute("aria-pressed")).toBe("true");

	// Trocar de aba fecha a conversa: o próximo clique no pin abre de novo, em vez de fechar.
	get(".tabs button", 1).focus();
	await click(".tabs button", 1);
	expect(get(pin).dataset.open).toBe("false");
	expect(document.activeElement).toBe(get(".tabs button", 1));
	await click(pin);
	expect(openNumber()).toBe("1");
});

test("o link do painel abre a conversa mesmo quando ela já foi resolvida", async () => {
	sessionStorage.setItem("macchiato:open", "c1");
	await open({}, [{ ...comment(1), resolvedAt: "2026-01-02T12:00:00Z" }, comment(2)]);
	await withPointAt(100);
	expect(get(".messages .text").textContent).toBe("Oi");
	expect(get(".resolve").textContent).toContain("Reabrir");
});

test("a resposta do painel aparece marcada; a de quem só usa o mesmo nome, não", async () => {
	const answered = comment(1);
	const [message] = answered.messages;
	if (!message) throw new Error("faltou mensagem");
	answered.messages = [
		message,
		{ ...message, id: "1", author: "Victor" },
		{ ...message, id: "2", author: "Victor", fromPanel: true },
	];
	await open({}, [answered]);
	await openThread(0);
	const marked = [...root.querySelectorAll(".messages li")].map((item) =>
		Boolean(item.querySelector(".team")),
	);
	expect(marked).toEqual([false, true]);
});

test("resposta atrasada não apaga o comentário que chegou depois dela", async () => {
	const answers: ((value: Comment[]) => void)[] = [];
	let warn = () => {};
	await open(
		{
			list: () => new Promise((done) => answers.push(done)),
			watch: (onChange) => {
				warn = onChange;
				return () => {};
			},
		},
		[comment(1)],
	);
	await click('[aria-label^="Ver comentários"]');
	warn();
	warn();
	await act(async () => answers[1]?.([comment(1), comment(2)]));
	await act(async () => answers[0]?.([comment(1)]));
	expect(root.querySelectorAll(".card").length).toBe(2);
});

test("cada recusa do servidor diz o que houve, e o texto escrito fica", async () => {
	localStorage.setItem("macchiato:name", "Samira");
	const api = createApi("http://x/", "chave");
	await open({ reply: api.reply, resolve: api.resolve });
	await openThread(0);
	await type("Minha resposta");
	const failureAfter = async (status: number, selector: string) => {
		vi.stubGlobal("fetch", async () => new Response("", { status }));
		await click(selector);
		await act(() => new Promise((done) => setTimeout(done)));
		return get(".failure").textContent;
	};
	expect(await failureAfter(429, ".primary")).toContain("Espere um minuto");
	expect(await failureAfter(409, ".primary")).toContain("limite de respostas");
	expect(await failureAfter(404, ".primary")).toContain("não vale mais");
	expect(await failureAfter(500, ".primary")).toContain("Confira a conexão");
	expect(get<HTMLTextAreaElement>("textarea").value).toBe("Minha resposta");
	expect(await failureAfter(429, ".resolve")).toContain("Espere um minuto");
});

test("projeto cheio não se confunde com conversa cheia", async () => {
	vi.stubGlobal("fetch", async () => new Response("", { status: 409 }));
	const { add } = createApi("http://x/", "chave");
	await expect(add({} as NewComment)).rejects.toThrow("limite de comentários");
});

test("comentário com endereço de fora abre aqui mesmo, sem levar a pessoa embora", async () => {
	const assign = vi.spyOn(location, "assign").mockImplementation(() => {});
	const planted = { ...comment(1), page: "//outro.com/x", pageTitle: "Contato" };
	await open({}, [planted, { ...comment(2), page: "/contato.html" }]);
	await openThread(0);
	expect(assign).not.toHaveBeenCalled();
	expect(get(".messages, .answer")).toBeTruthy();
	await click(".summary", 1);
	expect(assign).toHaveBeenCalledExactlyOnceWith("/contato.html");
});

test("conversa excluída no painel fecha aqui, e a barra volta", async () => {
	let warn = () => {};
	let comments = [comment(1), comment(2)];
	await open({
		list: async () => comments,
		watch: (onChange) => {
			warn = onChange;
			return () => {};
		},
	});
	await withPointAt(100);
	await click('[aria-label^="Comentário 1:"]');
	expect(root.querySelector('[role="dialog"]')).toBeTruthy();
	narrow.matches = true;
	await act(() => narrow.listeners.forEach((listener) => listener()));
	comments = [comment(2)];
	await act(async () => warn());
	expect(root.querySelector('[role="dialog"]')).toBeNull();
	expect(get(".dock .main").textContent).toContain("Comentar");
});
