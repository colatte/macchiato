import { LIMITS } from "./limits.ts";
import type { Anchor } from "./types.ts";

const SURE = 0.6;
const MAYBE = 0.45;
const SAME = 0.9;
const ALIKE = 0.5;
const TIE = 0.03;
const HEADINGS = "h1,h2,h3,h4,h5,h6";

export type Match = { element: Element; confidence: "sure" | "maybe" };

const tidy = (text: string) => text.replace(/\s+/g, " ").trim();

function* textNodes(element: Element): Generator<Text> {
	const walker = element.ownerDocument.createTreeWalker(element, 4);
	while (walker.nextNode()) {
		const node = walker.currentNode as Text;
		if (!/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE)$/.test(node.parentElement?.tagName ?? ""))
			yield node;
	}
}

// Para no limite em vez de ler textContent: um <main> inteiro passa por aqui a cada busca.
function textOf(element: Element): string {
	let text = "";
	for (const node of textNodes(element)) {
		text += ` ${node.data}`;
		if (text.length > LIMITS.text * 2) break;
	}
	return tidy(text).slice(0, LIMITS.text);
}

function labelOf(element: Element): string {
	for (const name of ["aria-label", "alt", "title", "placeholder", "name"]) {
		const value = element.getAttribute(name);
		if (value) return tidy(value).slice(0, LIMITS.text);
	}
	return "";
}

function refOf(element: Element): string {
	const raw = element.getAttribute("src") ?? element.getAttribute("href") ?? "";
	if (!raw || raw.startsWith("data:")) return "";
	let url: URL;
	try {
		url = new URL(raw, "http://x");
	} catch {
		return ""; // endereço malformado no site: o elemento só fica sem esta pista
	}
	// next/image esconde o arquivo original em ?url=
	const path = url.searchParams.get("url") ?? url.pathname;
	const file = path.split("?")[0]?.split("/").filter(Boolean).pop() ?? "";
	return file.replace(/[-.](?=[\w-]*\d)[\w-]{8,}(?=\.\w+$)/, "").slice(0, LIMITS.ref);
}

// Ids gerados por biblioteca (":r1:", "radix-12", "input-48213") mudam a cada build.
function idOf(element: Element): string {
	return /^[a-z][\w-]*$/i.test(element.id) && !/\d{3}|^(radix|headlessui)-/.test(element.id)
		? element.id.slice(0, LIMITS.id)
		: "";
}

/** Posição entre os irmãos da mesma tag; conta todos de uma vez, senão lista longa custa ao quadrado. */
function positionOf(element: Element, known: Map<Element, number>): number {
	if (!known.has(element)) {
		const counts = new Map<string, number>();
		for (const twin of element.parentElement?.children ?? [element]) {
			const position = (counts.get(twin.tagName) ?? 0) + 1;
			counts.set(twin.tagName, position);
			known.set(twin, position);
		}
	}
	return known.get(element) ?? 1;
}

function pathOf(element: Element, positions = new Map<Element, number>()): string[] {
	const steps: string[] = [];
	for (
		let node: Element | null = element;
		node && node.tagName !== "BODY" && node.tagName !== "HTML" && steps.length < LIMITS.path;
		node = node.parentElement
	) {
		steps.push(`${node.tagName.toLowerCase()}:${positionOf(node, positions)}`);
	}
	return steps;
}

function headingOf(element: Element, headings: Element[]): string {
	const own = element.closest(HEADINGS);
	const level = own ? Number(own.tagName[1]) : 7;
	let found = "";
	for (const heading of headings) {
		if (heading === own || heading.contains(element)) continue;
		if (!(heading.compareDocumentPosition(element) & 4)) break;
		if (Number(heading.tagName[1]) < level) found = textOf(heading);
	}
	return found;
}

const signatureOf = (element: Element) => textOf(element) || labelOf(element) || refOf(element);

/** O que já foi lido da página, para vários pins procurados de uma vez não relerem tudo. */
export function createReader() {
	const texts = new Map<Element, string>();
	const paths = new Map<Element, string[]>();
	const positions = new Map<Element, number>();
	const text = (element: Element) => {
		const known = texts.get(element) ?? textOf(element);
		texts.set(element, known);
		return known;
	};
	return {
		text,
		path(element: Element) {
			const known = paths.get(element) ?? pathOf(element, positions);
			paths.set(element, known);
			return known;
		},
		signature: (element: Element) => text(element) || labelOf(element) || refOf(element),
	};
}

const headingsIn = (root: ParentNode) => [...root.querySelectorAll(HEADINGS)];

export function describe(
	element: Element,
	x: number,
	y: number,
	word: Anchor["word"] = null,
): Anchor {
	const document = element.ownerDocument;
	const twins = [...document.getElementsByTagName(element.tagName)];
	const index = twins.indexOf(element);
	const neighbors = [
		...twins.slice(Math.max(0, index - 2), index),
		...twins.slice(index + 1, index + 3),
	]
		.filter((twin) => !twin.contains(element) && !element.contains(twin))
		.map(signatureOf)
		.filter(Boolean);
	return {
		tag: element.tagName.toLowerCase(),
		id: idOf(element),
		path: pathOf(element),
		text: textOf(element),
		label: labelOf(element),
		ref: refOf(element),
		heading: headingOf(element, headingsIn(document)),
		neighbors,
		x,
		y,
		word,
	};
}

/** Semelhança de 0 a 1 pelos pares de letras em comum (coeficiente de Dice). */
export function similarity(a: string, b: string): number {
	if (a === b) return 1;
	if (a.length < 2 || b.length < 2) return 0;
	const pairs = new Map<string, number>();
	for (let i = 0; i < a.length - 1; i++) {
		const pair = a.slice(i, i + 2).toLowerCase();
		pairs.set(pair, (pairs.get(pair) ?? 0) + 1);
	}
	let shared = 0;
	for (let i = 0; i < b.length - 1; i++) {
		const pair = b.slice(i, i + 2).toLowerCase();
		const left = pairs.get(pair) ?? 0;
		if (left > 0) {
			shared++;
			pairs.set(pair, left - 1);
		}
	}
	return (2 * shared) / (a.length + b.length - 2);
}

/** Teto de `similarity` só pelo tamanho dos textos. */
const mostSimilar = (a: string, b: string) =>
	a === b
		? 1
		: (2 * Math.max(0, Math.min(a.length, b.length) - 1)) / (a.length + b.length - 2 || 1);

// Compara das duas pontas: uma div nova em volta desloca um lado, mas não o outro.
function pathSimilarity(a: string[], b: string[]): number {
	const longest = Math.max(a.length, b.length);
	if (longest === 0) return 1;
	let fromLeaf = 0;
	let fromRoot = 0;
	for (let i = 0; i < Math.min(a.length, b.length); i++) {
		if (a[i] === b[i]) fromLeaf++;
		if (a[a.length - 1 - i] === b[b.length - 1 - i]) fromRoot++;
	}
	return Math.max(fromLeaf, fromRoot) / longest;
}

function elementAt(path: string[], body: Element): Element | null {
	let node: Element | null = body;
	for (const step of path.toReversed()) {
		const [tag = "", position = "1"] = step.split(":");
		const twins: Element[] = [...(node?.children ?? [])].filter(
			(child) => child.tagName.toLowerCase() === tag,
		);
		node = twins[Number(position) - 1] ?? null;
		if (!node) return null;
	}
	return node;
}

export function find(anchor: Anchor, document: Document, read = createReader()): Match | null {
	if (anchor.tag === "body" || anchor.tag === "html") {
		return { element: document.body, confidence: "sure" };
	}

	const signature = anchor.text || anchor.label || anchor.ref;
	const headings = headingsIn(document);

	const sameSpot = elementAt(anchor.path, document.body);
	if (
		sameSpot &&
		read.signature(sameSpot) === signature &&
		headingOf(sameSpot, headings) === anchor.heading
	) {
		return { element: sameSpot, confidence: "sure" };
	}

	const weights = {
		id: anchor.id ? 3 : 0,
		text: anchor.text ? 4 : 0,
		label: anchor.label ? 3 : 0,
		ref: anchor.ref ? 3 : 0,
		path: 2,
		heading: anchor.heading ? 2 : 0,
	};
	const total = Object.values(weights).reduce((sum, weight) => sum + weight, 0);

	let best: { element: Element; score: number; likeness: number } | null = null;
	let runnerUp = 0;
	for (const element of document.getElementsByTagName(anchor.tag)) {
		let score =
			(weights.id && idOf(element) === anchor.id ? weights.id : 0) +
			weights.label * (anchor.label ? similarity(anchor.label, labelOf(element)) : 0) +
			(weights.ref && refOf(element) === anchor.ref ? weights.ref : 0) +
			weights.path * pathSimilarity(anchor.path, read.path(element));
		// Comparar texto é o mais caro: só para quem, com ele, ainda alcançaria o mínimo.
		const text = anchor.text ? read.text(element) : "";
		const textAtMost = weights.text * mostSimilar(anchor.text, text);
		if ((score + textAtMost + weights.heading) / total < MAYBE) continue;
		score += weights.text * (anchor.text ? similarity(anchor.text, text) : 0);
		if ((score + weights.heading) / total < MAYBE) continue;

		const ownSignature = read.signature(element);
		const likeness = similarity(signature, ownSignature);
		// Quando o elemento marcado some, o vizinho ocupa o lugar dele e o caminho bate. Não é ele.
		const isNeighbor = anchor.neighbors.some((neighbor) => {
			const toNeighbor = similarity(neighbor, ownSignature);
			return toNeighbor >= SAME && toNeighbor > likeness;
		});
		if (isNeighbor) continue;

		if (anchor.heading) {
			score += weights.heading * similarity(anchor.heading, headingOf(element, headings));
		}
		score /= total;

		if (!best || score > best.score) {
			runnerUp = best?.score ?? 0;
			best = { element, score, likeness };
		} else {
			runnerUp = Math.max(runnerUp, score);
		}
	}

	if (!best || best.score < MAYBE) return null;
	// Lugar e título iguais com outro conteúdo somam pontos, mas não provam que é o mesmo ponto.
	const certain =
		best.score >= SURE && best.score - runnerUp > TIE && (!signature || best.likeness >= ALIKE);
	return { element: best.element, confidence: certain ? "sure" : "maybe" };
}

/** Letras em volta de uma posição do texto, para reencontrar a palavra depois. */
export function wordAt(element: Element, node: Node, offset: number): Anchor["word"] {
	let text = "";
	let position = -1;
	for (const part of textNodes(element)) {
		if (part === node) position = text.length + offset;
		text += part.data;
	}
	if (position < 0) return null;
	return {
		before: text.slice(Math.max(0, position - LIMITS.word), position),
		after: text.slice(position, position + LIMITS.word),
	};
}

export function findWord(
	element: Element,
	word: NonNullable<Anchor["word"]>,
): { node: Text; offset: number } | null {
	const parts = [...textNodes(element)];
	const text = parts.map((part) => part.data).join("");
	const whole = text.indexOf(word.before + word.after);
	let position = whole < 0 ? -1 : whole + word.before.length;
	if (position < 0 && word.after.trim().length > 3) position = text.indexOf(word.after);
	if (position < 0 && word.before.trim().length > 3) {
		const start = text.indexOf(word.before);
		if (start >= 0) position = start + word.before.length;
	}
	if (position < 0) return null;

	for (const node of parts) {
		if (position <= node.length) return { node, offset: position };
		position -= node.length;
	}
	return null;
}
