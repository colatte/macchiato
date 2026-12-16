import type { ComponentChildren } from "preact";
import { useEffect, useId, useRef } from "preact/hooks";

type Props = {
	/** O botão que abre. */
	button: ComponentChildren;
	buttonClass: string;
	label: string;
	tip?: string;
	class: string;
	/** Abaixo do botão, pela direita; ou acima dele, pela esquerda. */
	side: "below" | "above";
	children: ComponentChildren;
};

const GAP = 8;

/** Popover do navegador: fecha no Esc e no clique fora, devolve o foco e fica acima de tudo. */
export function Popup({ button, buttonClass, label, tip, class: name, side, children }: Props) {
	const id = useId();
	const opener = useRef<HTMLButtonElement>(null);
	const popup = useRef<HTMLDivElement>(null);

	function place() {
		const from = opener.current?.getBoundingClientRect();
		if (!from || !popup.current) return;
		const { style } = popup.current;
		if (side === "below") {
			style.top = `${from.bottom + GAP}px`;
			style.right = `${Math.max(12, document.documentElement.clientWidth - from.right)}px`;
		} else {
			style.bottom = `${innerHeight - from.top + GAP}px`;
			style.left = `${from.left}px`;
		}
	}

	// Escolher um link leva a outro lugar: o popup sai da frente.
	useEffect(() => {
		const box = popup.current;
		const leave = ({ target }: Event) => {
			if (target instanceof Element && target.closest("a")) box?.hidePopover();
		};
		box?.addEventListener("click", leave);
		return () => box?.removeEventListener("click", leave);
	}, []);

	return (
		<>
			<button
				ref={opener}
				type="button"
				class={buttonClass}
				aria-label={label}
				data-tip={tip}
				popovertarget={id}
			>
				{button}
			</button>
			<div
				ref={popup}
				id={id}
				popover="auto"
				class={`popup ${name}`}
				data-side={side}
				onBeforeToggle={(event) => event.newState === "open" && place()}
			>
				{children}
			</div>
		</>
	);
}
