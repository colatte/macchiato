import { describe, findWord, wordAt } from "./anchor.ts";
import type { Anchor } from "./types.ts";

export type Point = { x: number; y: number };

const IGNORED = "[data-macchiato-ignore]";
const NOT_TAPPABLE = "iframe, :disabled";

const contains = (box: DOMRect, { x, y }: Point) =>
	x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;

/** O elemento do site naquele ponto da janela, sem contar o próprio widget. */
export function elementAt(point: Point, host: Element): Element | null {
	const hit = document
		.elementsFromPoint(point.x, point.y)
		.find((element) => element !== host && !element.closest(IGNORED));
	if (!hit) return null;
	// Durante a marcação, iframe e botão desativado deixam o toque passar; aqui voltam a contar.
	const below = [...hit.querySelectorAll(NOT_TAPPABLE)].find((element) =>
		contains(element.getBoundingClientRect(), point),
	);
	const element = below ?? hit;
	// Um traço dentro do ícone não diz nada; o ícone inteiro, sim.
	return element.closest("svg") ?? element;
}

function caretAt({ x, y }: Point): { node: Node; offset: number } | null {
	if (document.caretPositionFromPoint) {
		const caret = document.caretPositionFromPoint(x, y);
		return caret && { node: caret.offsetNode, offset: caret.offset };
	}
	const range = document.caretRangeFromPoint?.(x, y);
	return range ? { node: range.startContainer, offset: range.startOffset } : null;
}

function boxOfCaret(node: Node, offset: number): DOMRect | null {
	const range = document.createRange();
	const length = node.textContent?.length ?? 0;
	range.setStart(node, Math.min(offset, length));
	range.setEnd(node, Math.min(offset + 1, length));
	const boxes = range.getClientRects();
	return boxes[boxes.length - 1] ?? null;
}

function wordUnder(element: Element, point: Point): Anchor["word"] {
	const caret = caretAt(point);
	if (!caret || caret.node.nodeType !== Node.TEXT_NODE || !element.contains(caret.node))
		return null;
	const box = boxOfCaret(caret.node, caret.offset);
	// O navegador devolve a letra mais próxima mesmo quando o toque foi longe do texto.
	if (
		!box ||
		Math.abs(box.left - point.x) > 14 ||
		point.y < box.top - 4 ||
		point.y > box.bottom + 4
	) {
		return null;
	}
	return wordAt(element, caret.node, caret.offset);
}

const share = (value: number, start: number, size: number) =>
	size > 0 ? Math.min(1, Math.max(0, (value - start) / size)) : 0.5;

export function anchorAt(element: Element, point: Point): Anchor {
	const box = element.getBoundingClientRect();
	return describe(
		element,
		share(point.x, box.left, box.width),
		share(point.y, box.top, box.height),
		wordUnder(element, point),
	);
}

/** Onde o pin fica agora, em coordenadas da janela. */
export function pointOf(element: Element, anchor: Anchor): Point {
	const word = anchor.word && findWord(element, anchor.word);
	const box = word && boxOfCaret(word.node, word.offset);
	if (box && box.height > 0) return { x: box.left, y: box.top + box.height / 2 };
	const { left, top, width, height } = element.getBoundingClientRect();
	return { x: left + width * anchor.x, y: top + height * anchor.y };
}

/** Falso quando o elemento existe mas não aparece: menu fechado, aba, carrossel, versão de celular. */
export function isShown(element: Element, point: Point): boolean {
	const { width, height } = element.getBoundingClientRect();
	if (width === 0 && height === 0) return false;
	if (!element.checkVisibility({ visibilityProperty: true })) return false;
	for (let parent = element.parentElement; parent; parent = parent.parentElement) {
		if (parent === document.body || parent === document.documentElement) break;
		const { overflowX, overflowY } = getComputedStyle(parent);
		if (overflowX === "visible" && overflowY === "visible") continue;
		const box = parent.getBoundingClientRect();
		const margin = 2;
		if (
			(overflowX !== "visible" &&
				(point.x < box.left - margin || point.x > box.right + margin)) ||
			(overflowY !== "visible" &&
				(point.y < box.top - margin || point.y > box.bottom + margin))
		) {
			return false;
		}
	}
	return true;
}
