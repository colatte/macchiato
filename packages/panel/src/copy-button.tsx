import { Check, Copy } from "lucide-preact";
import { useEffect, useState } from "preact/hooks";

type Props = { text: string; label: string; class?: string };

export function CopyButton({ text, label, class: name = "button" }: Props) {
	const [state, setState] = useState<"ready" | "copied" | "failed">("ready");
	useEffect(() => {
		if (state === "ready") return;
		const timer = setTimeout(() => setState("ready"), 2000);
		return () => clearTimeout(timer);
	}, [state]);

	async function copy() {
		try {
			await navigator.clipboard.writeText(text);
			setState("copied");
		} catch {
			// Sem https o navegador não deixa copiar: mostra o texto para a pessoa copiar.
			setState("failed");
			prompt(label, text);
		}
	}

	return (
		<button type="button" class={name} data-copied={state === "copied"} onClick={copy}>
			{state === "copied" ? (
				<Check size={15} strokeWidth={2.25} aria-hidden="true" />
			) : (
				<Copy size={15} aria-hidden="true" />
			)}
			<span aria-live="polite">{state === "copied" ? "Copiado" : label}</span>
		</button>
	);
}
