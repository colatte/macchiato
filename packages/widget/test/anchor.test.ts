import { beforeEach, expect, test } from "vitest";

import { describe as capture, find, findWord, similarity, wordAt } from "../src/anchor.ts";
import { LIMITS } from "../src/limits.ts";

const page = `
	<header><a href="/">Ateliê</a><nav><a href="/pecas">Peças</a><a href="/oficinas">Oficinas</a></nav></header>
	<main>
		<section><h1>Cerâmica feita devagar</h1><p>Cada peça leva três semanas entre o torno e a prateleira.</p></section>
		<section>
			<h2>Peças da estação</h2>
			<ul>
				<li><img src="/img/jarro.svg" alt="Jarro de bico largo"><h3>Jarro Aurora</h3><p>Para água ou flores altas.</p><a href="/pecas">Ver peça</a></li>
				<li><img src="/img/tigela.svg" alt="Tigela funda"><h3>Tigela Sereno</h3><p>Sopa, salada ou fruta em cima da mesa.</p><a href="/pecas">Ver peça</a></li>
				<li><img src="/img/xicara.svg" alt="Xícara sem asa"><h3>Xícara Brisa</h3><p>Cabe um café coado inteiro.</p><a href="/pecas">Ver peça</a></li>
			</ul>
		</section>
		<section><h2>Visite</h2><p>Rua das Laranjeiras, aberto de terça a sábado.</p></section>
	</main>`;

const all = (selector: string) => [...document.querySelectorAll(selector)];
const pick = (selector: string, index = 0) => {
	const element = all(selector)[index];
	if (!element) throw new Error(`não achei ${selector} [${index}]`);
	return element;
};
const anchorOf = (element: Element) => capture(element, 0.5, 0.5);

beforeEach(() => {
	document.body.innerHTML = page;
});

test("página igual: todo elemento é reencontrado com certeza", () => {
	for (const element of all("main *")) {
		expect(find(anchorOf(element), document)).toEqual({ element, confidence: "sure" });
	}
});

test("aviso novo no topo não desloca o pin", () => {
	const target = pick("li p", 1);
	const anchor = anchorOf(target);
	document.body.insertAdjacentHTML(
		"afterbegin",
		"<section><p>Frete grátis esta semana.</p></section>",
	);
	pick("main").insertAdjacentHTML(
		"afterbegin",
		"<section><h2>Novidade</h2><p>Chegou o esmalte azul.</p></section>",
	);
	expect(find(anchor, document)).toEqual({ element: target, confidence: "sure" });
});

test("cartões em outra ordem: o pin vai junto com o cartão certo", () => {
	const link = pick("li a", 0);
	const photo = pick("li img", 2);
	const anchors = [anchorOf(link), anchorOf(photo)];
	const list = pick("ul");
	list.append(...all("li").toReversed());
	expect(anchors.map((anchor) => find(anchor, document)?.element)).toEqual([link, photo]);
});

test("texto levemente editado continua sendo o mesmo ponto", () => {
	const target = pick("section p", 0);
	const anchor = anchorOf(target);
	target.textContent = "Cada peça leva quatro semanas entre o torno e a sua prateleira.";
	expect(find(anchor, document)).toEqual({ element: target, confidence: "sure" });
});

test("texto trocado por outro no mesmo lugar: acha, mas avisa que não tem certeza", () => {
	const target = pick("section p", 0);
	const anchor = anchorOf(target);
	target.textContent = "Um ateliê pequeno, com forno a lenha.";
	expect(find(anchor, document)).toEqual({ element: target, confidence: "maybe" });
});

test.each([
	["o cartão", "li", "li"],
	["o título do cartão", "li h3", "li"],
	["a foto do cartão", "li img", "li"],
	["o texto do cartão", "li p", "li"],
])("%s apagado não gruda no vizinho", (_, target, removed) => {
	const anchor = anchorOf(pick(target, 1));
	pick(removed, 1).remove();
	expect(find(anchor, document)).toBeNull();
});

test("o primeiro e o último cartão apagados também não grudam no vizinho", () => {
	const first = anchorOf(pick("li h3", 0));
	const last = anchorOf(pick("li h3", 2));
	pick("li", 2).remove();
	pick("li", 0).remove();
	expect([find(first, document), find(last, document)]).toEqual([null, null]);
});

test("div nova em volta do conteúdo não perde o ponto", () => {
	const target = pick("li a", 1);
	const anchor = anchorOf(target);
	const wrapper = document.createElement("div");
	const main = pick("main");
	wrapper.append(...main.childNodes);
	main.append(wrapper);
	expect(find(anchor, document)).toEqual({ element: target, confidence: "sure" });
});

test("imagem com hash de build novo é a mesma imagem", () => {
	document.body.innerHTML = `<img src="/a/foto-Dxy67po8.webp"><img src="/a/mapa-B1c2d3e4.webp">`;
	const anchor = anchorOf(pick("img", 1));
	document.body.innerHTML = `<p>Novo</p><img src="/a/mapa-Zz99yy88.webp"><img src="/a/foto-Qq11ww22.webp">`;
	expect(find(anchor, document)?.element).toBe(pick("img", 0));
});

test("a palavra é reencontrada mesmo com texto novo antes dela e dividida em spans", () => {
	const target = pick("section p", 0);
	const node = target.firstChild as Text;
	const word = wordAt(target, node, node.data.indexOf("torno"));
	if (!word) throw new Error("sem palavra");
	target.innerHTML =
		"Devagar: cada peça leva <b>três semanas</b> entre o <i>torno e a</i> prateleira.";
	const found = findWord(target, word);
	if (!found) throw new Error("não achei a palavra");
	const rest = document.createRange();
	rest.setStart(found.node, found.offset);
	rest.setEndAfter(target.lastChild as Node);
	expect(rest.toString()).toBe("torno e a prateleira.");
});

test("palavra que saiu do texto não é inventada", () => {
	const target = pick("section p", 0);
	const node = target.firstChild as Text;
	const word = wordAt(target, node, 10);
	target.textContent = "Outro texto.";
	expect(word && findWord(target, word)).toBeNull();
});

test("semelhança vai de 0 a 1", () => {
	expect(similarity("casa", "casa")).toBe(1);
	expect(similarity("casa", "")).toBe(0);
	expect(similarity("casa azul", "casa verde")).toBeGreaterThan(0.3);
});

test("endereço malformado na página não derruba a busca", () => {
	const target = pick("nav a", 1);
	const anchor = anchorOf(target);
	pick("nav").insertAdjacentHTML("afterbegin", `<a href="http://"></a>`);
	expect(find(anchor, document)?.element).toBe(target);
});

test("nada do que descreve o ponto passa do que o servidor aceita", () => {
	const long = "a".repeat(2000);
	const deep = `${"<div>".repeat(300)}<a id="${long}" href="/${long}" title="${long}"></a>`;
	document.body.innerHTML = `<h1>${long}</h1><a href="/b${long}"></a>${deep}`;
	const anchor = anchorOf(pick("a", 1));
	expect(anchor.id.length).toBeLessThanOrEqual(LIMITS.id);
	expect(anchor.ref.length).toBeLessThanOrEqual(LIMITS.ref);
	expect(anchor.label.length).toBeLessThanOrEqual(LIMITS.text);
	expect(anchor.heading.length).toBeLessThanOrEqual(LIMITS.text);
	expect(anchor.path.length).toBeLessThanOrEqual(LIMITS.path);
	expect(anchor.neighbors.length).toBe(1);
	for (const neighbor of anchor.neighbors)
		expect(neighbor.length).toBeLessThanOrEqual(LIMITS.text);
});
