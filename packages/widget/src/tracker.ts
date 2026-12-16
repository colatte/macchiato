import { createReader, find, type Match } from "./anchor.ts";
import { isShown, pointOf, type Point } from "./place.ts";
import type { Anchor } from "./types.ts";

export type Spot = Point & { status: "sure" | "maybe" | "hidden" | "lost" };

// Descanso depois de procurar, em vezes o que a busca levou: ela fica com menos de 10% do tempo.
const REST = 10;

type Pinned = { id: string; anchor: Anchor };

/**
 * Mantém cada pin em cima do seu elemento. As posições são da página, não da janela: assim o
 * navegador rola os pins junto com o conteúdo, sem atraso.
 */
export function createTracker(
	host: HTMLElement,
	layer: HTMLElement,
	onChange: (spots: Map<string, Spot>) => void,
) {
	let pinned: Pinned[] = [];
	let matches = new Map<string, Match | null>();
	let last = "";
	let frame = 0;
	let stale = { matches: true, size: true };
	let searchAfter = 0;
	let waiting: ReturnType<typeof setTimeout> | undefined;

	function search() {
		const start = performance.now();
		if (start < searchAfter) {
			waiting ??= setTimeout(() => {
				waiting = undefined;
				schedule();
			}, searchAfter - start);
			return;
		}
		const read = createReader();
		matches = new Map(pinned.map(({ id, anchor }) => [id, find(anchor, document, read)]));
		stale.matches = false;
		const end = performance.now();
		searchAfter = end + (end - start) * REST;
	}

	function resize() {
		// Zera antes de medir: a própria camada conta na altura da página.
		layer.style.width = "0";
		layer.style.height = "0";
		const { scrollHeight, clientWidth } = document.documentElement;
		layer.style.width = `${clientWidth}px`;
		layer.style.height = `${scrollHeight}px`;
	}

	function update() {
		frame = 0;
		if (stale.matches) search();
		if (stale.size) resize();
		stale.size = false;

		const origin = host.getBoundingClientRect();
		const spots = new Map<string, Spot>();
		for (const { id, anchor } of pinned) {
			const match = matches.get(id);
			if (!match) {
				spots.set(id, { x: 0, y: 0, status: "lost" });
				continue;
			}
			const point = pointOf(match.element, anchor);
			spots.set(id, {
				x: Math.round(point.x - origin.left),
				y: Math.round(point.y - origin.top),
				status: isShown(match.element, point) ? match.confidence : "hidden",
			});
		}
		const now = JSON.stringify([...spots]);
		if (now === last) return;
		last = now;
		onChange(spots);
	}

	function schedule(what: Partial<typeof stale> = {}) {
		stale = { matches: stale.matches || !!what.matches, size: stale.size || !!what.size };
		frame ||= requestAnimationFrame(update);
	}

	const onMove = () => schedule();
	const onLayout = () => schedule({ size: true });
	const mutations = new MutationObserver((records) => {
		// Animação do site muda style a cada quadro: basta reposicionar. Altura nova vem do ResizeObserver.
		const content = records.some((record) => record.type !== "attributes");
		schedule({ matches: content, size: content });
	});
	mutations.observe(document.body, {
		subtree: true,
		childList: true,
		characterData: true,
		attributes: true,
		attributeFilter: ["class", "style", "hidden", "open", "src", "aria-expanded"],
	});
	const sizes = new ResizeObserver(onLayout);
	sizes.observe(document.body);
	window.addEventListener("scroll", onMove, { capture: true, passive: true });
	window.addEventListener("resize", onLayout);
	window.addEventListener("load", onLayout, { capture: true });
	document.addEventListener("transitionend", onLayout);
	document.addEventListener("animationend", onLayout);
	document.fonts.addEventListener("loadingdone", onLayout);

	return {
		pin(next: Pinned[]) {
			pinned = next;
			last = "";
			searchAfter = 0;
			schedule({ matches: true, size: true });
		},
		elementOf: (id: string) => matches.get(id)?.element ?? null,
	};
}

export type Tracker = ReturnType<typeof createTracker>;
