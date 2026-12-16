import { GripHorizontal, List as ListIcon, MessageCirclePlus, X } from "lucide-preact";
import type { ComponentChildren, RefObject } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";

import { recall, remember } from "../memory.ts";

type Place = { side: "left" | "right"; y: number };

const STEP = 0.05;
const within = (y: number) => Math.min(1, Math.max(0, y));

function recallPlace(): Place {
	const [side, y] = recall("localStorage", "rail").split(" ");
	const saved = Number(y);
	return {
		side: side === "left" ? "left" : "right",
		y: Number.isFinite(saved) ? within(saved) : 0.5,
	};
}

type Props = {
	host: HTMLElement;
	launcher: RefObject<HTMLButtonElement>;
	placing: boolean;
	openCount: number;
	onComment: () => void;
	onList: () => void;
	children?: ComponentChildren;
};

/** Barra do computador: fica na lateral e sai da frente quando arrastada. */
export function Rail({ host, launcher, placing, openCount, onComment, onList, children }: Props) {
	const [place, setPlace] = useState(recallPlace);
	const dragging = useRef(false);

	// A lista e os avisos abrem do lado em que a barra está.
	useLayoutEffect(() => {
		host.dataset.rail = place.side;
	}, [host, place.side]);

	function move(next: Place) {
		setPlace(next);
		remember("localStorage", "rail", `${next.side} ${next.y.toFixed(3)}`);
	}

	function onKeyDown(event: KeyboardEvent) {
		const moves: Record<string, Place> = {
			ArrowUp: { ...place, y: within(place.y - STEP) },
			ArrowDown: { ...place, y: within(place.y + STEP) },
			ArrowLeft: { ...place, side: "left" },
			ArrowRight: { ...place, side: "right" },
		};
		const next = moves[event.key];
		if (!next) return;
		event.preventDefault();
		move(next);
	}

	return (
		<div class="rail" style={{ "--y": place.y }}>
			{children}
			<button
				ref={launcher}
				type="button"
				class="tool main"
				aria-label="Comentar"
				aria-pressed={placing}
				onClick={onComment}
			>
				{placing ? (
					<X size={20} aria-hidden="true" />
				) : (
					<MessageCirclePlus size={20} aria-hidden="true" />
				)}
				<span class="tip" aria-hidden="true">
					{placing ? "Cancelar" : "Comentar"}
				</span>
			</button>
			<button
				type="button"
				class="tool"
				aria-label={`Ver comentários, ${openCount} em aberto`}
				onClick={onList}
			>
				<ListIcon size={20} aria-hidden="true" />
				{openCount > 0 && <span class="badge">{openCount}</span>}
				<span class="tip" aria-hidden="true">
					Comentários
				</span>
			</button>
			<button
				type="button"
				class="grip"
				aria-label="Mover a barra. Use as setas ou arraste."
				onMouseDown={(event) => event.preventDefault()}
				onPointerDown={(event) => {
					dragging.current = true;
					event.currentTarget.setPointerCapture(event.pointerId);
				}}
				onPointerMove={(event) => {
					if (!dragging.current) return;
					const rail = event.currentTarget.parentElement?.offsetHeight ?? 0;
					move({
						side: event.clientX < innerWidth / 2 ? "left" : "right",
						// O ponteiro segura o pé da barra; a posição guardada é a do meio dela.
						y: within((event.clientY - rail / 2 + 10) / innerHeight),
					});
				}}
				onPointerUp={() => (dragging.current = false)}
				onPointerCancel={() => (dragging.current = false)}
				onKeyDown={onKeyDown}
			>
				<GripHorizontal size={16} aria-hidden="true" />
			</button>
		</div>
	);
}
