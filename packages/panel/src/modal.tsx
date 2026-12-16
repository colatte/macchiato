import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

type Props = { class: string; label: string; onClose: () => void; children: ComponentChildren };

/** `<dialog>` do navegador: prende o foco, fecha no Esc e deixa o resto da página inerte. */
export function Modal({ class: name, label, onClose, children }: Props) {
	const dialog = useRef<HTMLDialogElement>(null);

	useLayoutEffect(() => {
		const before = document.activeElement;
		dialog.current?.showModal();
		return () => {
			if (before instanceof HTMLElement) before.focus({ preventScroll: true });
		};
	}, []);

	return (
		<dialog
			ref={dialog}
			class={name}
			aria-label={label}
			// Quem tira da tela é o Presence, depois da animação de saída.
			onCancel={(event) => {
				event.preventDefault();
				onClose();
			}}
			onPointerDown={(event) => event.target === dialog.current && onClose()}
		>
			<div class="modal-body">{children}</div>
		</dialog>
	);
}
