import type { VNode } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";

type Child = VNode | false | null | undefined;

/**
 * Segura na tela o que acabou de sair até a animação de saída terminar. Cada filho precisa de
 * `key`; a animação fica no CSS, em `[data-leaving] > .classe`.
 */
export function Presence({ children }: { children: Child | Child[] }) {
	const [, redraw] = useState(0);
	const last = useRef<VNode[]>([]);

	const present = [children].flat().filter((child) => !!child);
	const keys = new Set(present.map((child) => child.key));
	const drawn = [...present];
	for (const [index, old] of last.current.entries()) {
		if (keys.has(old.key)) continue;
		const before = last.current[index - 1];
		drawn.splice(before ? drawn.findIndex((one) => one.key === before.key) + 1 : 0, 0, old);
	}
	last.current = drawn;

	return (
		<>
			{drawn.map((child) => (
				<Slot
					key={child.key}
					leaving={!keys.has(child.key)}
					onGone={() => {
						last.current = last.current.filter((one) => one.key !== child.key);
						redraw((count) => count + 1);
					}}
				>
					{child}
				</Slot>
			))}
		</>
	);
}

type SlotProps = { leaving: boolean; onGone: () => void; children: VNode };

function Slot({ leaving, onGone, children }: SlotProps) {
	const slot = useRef<HTMLDivElement>(null);
	const gone = useRef(onGone);
	gone.current = onGone;

	useLayoutEffect(() => {
		if (!leaving) return;
		let active = true;
		// Sem animação (movimento reduzido), a lista vem vazia e a saída é imediata.
		const running = slot.current?.firstElementChild?.getAnimations?.() ?? [];
		if (running.length === 0) return gone.current();
		void Promise.allSettled(running.map((animation) => animation.finished)).then(() => {
			if (active) gone.current();
		});
		return () => {
			active = false;
		};
	}, [leaving]);

	return (
		<div ref={slot} class="slot" data-leaving={leaving || undefined} inert={leaving}>
			{children}
		</div>
	);
}
