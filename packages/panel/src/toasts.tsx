import { X } from "lucide-preact";
import { useEffect, useRef, useState } from "preact/hooks";

import { Presence } from "@repo/widget/ui/presence.tsx";

const LASTS = 6000;

type Toast = { id: number; text: string; detail?: string; action?: string; onAction?: () => void };

let next = 0;
let show: (toast: Toast) => void = () => {};

/** Aviso passageiro no canto, com uma ação opcional ("Desfazer", "Abrir"). */
export const toast = (content: Omit<Toast, "id">) => show({ ...content, id: ++next });

export function Toasts() {
	const [toasts, setToasts] = useState<Toast[]>([]);
	const region = useRef<HTMLOutputElement>(null);
	const remove = (id: number) => setToasts((all) => all.filter((one) => one.id !== id));

	useEffect(() => {
		show = (added) => setToasts((all) => [...all.slice(-2), added]);
		return () => {
			show = () => {};
		};
	}, []);

	useEffect(() => {
		// Reabrir põe os avisos acima de uma janela aberta depois deles.
		if (toasts.length === 0) return;
		region.current?.hidePopover();
		region.current?.showPopover();
	}, [toasts.length]);

	return (
		<output ref={region} class="toasts" popover="manual">
			<Presence>
				{toasts.map((one) => (
					<Item key={one.id} toast={one} onClose={() => remove(one.id)} />
				))}
			</Presence>
		</output>
	);
}

function Item({
	toast: { text, detail, action, onAction },
	onClose,
}: {
	toast: Toast;
	onClose: () => void;
}) {
	const [held, setHeld] = useState(false);
	const close = useRef(onClose);
	close.current = onClose;
	// Com o mouse ou o foco em cima, espera.
	useEffect(() => {
		if (held) return;
		const timer = setTimeout(() => close.current(), LASTS);
		return () => clearTimeout(timer);
	}, [held]);
	return (
		<div
			class="toast"
			onPointerEnter={() => setHeld(true)}
			onPointerLeave={() => setHeld(false)}
			onFocusIn={() => setHeld(true)}
			onFocusOut={() => setHeld(false)}
		>
			<p>
				<b>{text}</b>
				{detail && <span>{detail}</span>}
			</p>
			{action && (
				<button
					type="button"
					class="button"
					onClick={() => {
						onAction?.();
						onClose();
					}}
				>
					{action}
				</button>
			)}
			<button type="button" class="icon" aria-label="Fechar aviso" onClick={onClose}>
				<X size={15} aria-hidden="true" />
			</button>
		</div>
	);
}
