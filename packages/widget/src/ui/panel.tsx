import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";

import type { Point } from "../place.ts";

const GAP = 12;
const PIN = 44;
// Faixa da barra lateral, que o painel não invade.
const RAIL = 72;
// Altura do desenho do pin aberto: o topo do painel nasce alinhado com ele.
const PIN_TOP = 38;

type Props = {
	label: string;
	compact: boolean;
	/** Onde está o pin agora, na janela. Nulo quando o ponto não existe mais na página. */
	locate: () => Point | null;
	/** Muda quando o pin muda de lugar, para o painel acompanhar. */
	spotKey: string;
	host: HTMLElement;
	children: ComponentChildren;
};

/** Conversa ao lado do pin no computador; gaveta no celular, com o pin sempre à vista. */
export function Panel({ label, compact, locate, spotKey, host, children }: Props) {
	const panel = useRef<HTMLDivElement>(null);
	const [place, setPlace] = useState<{
		left: number;
		top: number;
		side: "left" | "right";
	} | null>(null);
	const [dock, setDock] = useState<"bottom" | "top">("bottom");

	useLayoutEffect(() => {
		const element = panel.current;
		if (!element) return;

		function settleSheet(sheet: HTMLElement) {
			const before = locate();
			if (!before) return setDock("bottom");
			const visible = window.visualViewport?.height ?? window.innerHeight;
			const free = visible - sheet.offsetHeight;
			const start = window.scrollY;
			const isInSight = before.y > PIN + GAP && before.y < free - GAP;
			if (!isInSight) {
				window.scrollBy({
					top: before.y - Math.max(PIN + GAP, free * 0.6),
					behavior: "instant",
				});
			}
			const after = locate() ?? before;
			// Elemento fixo não anda com a rolagem: a página volta para onde a pessoa estava.
			if (!isInSight && Math.abs(after.y - before.y) < 1) {
				window.scrollTo({ top: start, behavior: "instant" });
			}
			// No pé da página, ou em elemento fixo, a rolagem não tira o pin de trás da gaveta.
			setDock(after.y > free - GAP ? "top" : "bottom");
		}

		function settlePopover(popover: HTMLElement) {
			const point = locate();
			if (!point) return setPlace(null);
			const origin = host.getBoundingClientRect();
			const { offsetWidth: width, offsetHeight: height } = popover;
			const fitsRight = point.x + PIN + width + RAIL <= document.documentElement.clientWidth;
			const left = fitsRight ? point.x + PIN : Math.max(GAP, point.x - width - GAP);
			const top = Math.max(
				GAP,
				Math.min(point.y - PIN_TOP, window.innerHeight - height - GAP),
			);
			setPlace({
				left: left - origin.left,
				top: top - origin.top,
				side: fitsRight ? "right" : "left",
			});
		}

		const settle = () => (compact ? settleSheet(element) : settlePopover(element));
		settle();
		const size = new ResizeObserver(settle);
		size.observe(element);
		return () => size.disconnect();
		// oxlint-disable-next-line react/exhaustive-deps -- locate muda a cada render; spotKey diz quando importa
	}, [compact, spotKey, host]);

	const shape = compact ? `sheet dock-${dock}` : place ? "popover" : "popover loose";
	return (
		<div
			ref={panel}
			// oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- <dialog> traz posição própria do navegador
			role="dialog"
			aria-label={label}
			tabIndex={-1}
			data-side={place?.side}
			class={`panel ${shape}`}
			style={
				!compact && place ? { left: `${place.left}px`, top: `${place.top}px` } : undefined
			}
		>
			{children}
		</div>
	);
}
