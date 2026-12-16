import type { Point } from "./place.ts";

const EVENTS = [
	"pointerdown",
	"pointerup",
	"mousedown",
	"mouseup",
	"touchstart",
	"touchend",
	"click",
	"dblclick",
	"auxclick",
] as const;

const TAP_DISTANCE = 10;

type Options = {
	host: Element;
	onHover: (point: Point | null) => void;
	onPlace: (point: Point) => void;
	onCancel: () => void;
};

/**
 * Enquanto ativo, o próximo toque marca um ponto em vez de acionar o site. Nada cobre a página,
 * então rolar e ampliar com os dedos continua funcionando.
 */
export function startPlacing({ host, onHover, onPlace, onCancel }: Options) {
	let active = true;
	let ghostsComing = false;
	let start: Point | null = null;

	const style = document.createElement("style");
	style.textContent =
		"*{cursor:crosshair!important}iframe,:disabled{pointer-events:none!important}";
	document.head.append(style);

	function release() {
		for (const type of EVENTS) window.removeEventListener(type, onEvent, true);
	}

	function swallow(event: Event) {
		event.stopImmediatePropagation();
		if (event.cancelable && !event.type.startsWith("touch")) event.preventDefault();
	}

	function onEvent(event: Event) {
		if (!active) {
			// Depois do toque ainda vêm mouseup e click, que acionariam o link marcado. Não dá para
			// contar tempo: em página pesada eles demoram. Acabam no click ou quando outro gesto começa.
			const isKeyboard =
				event instanceof MouseEvent && event.type === "click" && event.detail === 0;
			if (event.type === "pointerdown" || isKeyboard) return release();
			swallow(event);
			if (event.type === "click") release();
			return;
		}
		if (event.composedPath().includes(host)) return;
		swallow(event);
		if (!(event instanceof PointerEvent) || !event.isPrimary || event.button !== 0) return;

		const point = { x: event.clientX, y: event.clientY };
		if (event.type === "pointerdown") start = point;
		if (event.type === "pointerup" && start) {
			const moved = Math.hypot(point.x - start.x, point.y - start.y);
			start = null;
			if (moved >= TAP_DISTANCE) return;
			active = false;
			ghostsComing = true;
			onPlace(point);
		}
	}

	function onMove(event: PointerEvent) {
		if (!active || event.pointerType !== "mouse") return;
		onHover(
			event.composedPath().includes(host) ? null : { x: event.clientX, y: event.clientY },
		);
	}

	// Rolar a página com o dedo termina em pointercancel: não é um toque.
	const onPointerCancel = () => {
		start = null;
	};

	function onKey(event: KeyboardEvent) {
		if (!active) return;
		const focused = document.activeElement;
		if (event.key === "Escape") {
			event.stopImmediatePropagation();
			onCancel();
		} else if (
			event.key === "Enter" &&
			focused &&
			focused !== document.body &&
			focused !== host
		) {
			event.preventDefault();
			event.stopImmediatePropagation();
			const { left, top, width, height } = focused.getBoundingClientRect();
			active = false;
			onPlace({ x: left + width / 2, y: top + height / 2 });
		}
	}

	for (const type of EVENTS)
		window.addEventListener(type, onEvent, { capture: true, passive: false });
	window.addEventListener("pointermove", onMove, { capture: true, passive: true });
	window.addEventListener("pointercancel", onPointerCancel, true);
	window.addEventListener("keydown", onKey, true);

	return () => {
		active = false;
		style.remove();
		onHover(null);
		window.removeEventListener("pointermove", onMove, true);
		window.removeEventListener("pointercancel", onPointerCancel, true);
		window.removeEventListener("keydown", onKey, true);
		if (!ghostsComing) release();
	};
}
