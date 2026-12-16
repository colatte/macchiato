import { CheckIcon, CopyIcon } from "lucide-react";
import { useEffect, useState, type ComponentProps } from "react";

import { Button } from "@/components/ui/button";

type Props = Omit<ComponentProps<typeof Button>, "onClick" | "children"> & {
	text: string;
	label: string;
};

export function CopyButton({ text, label, variant = "outline", ...rest }: Props) {
	const [copied, setCopied] = useState(false);
	useEffect(() => {
		if (!copied) return;
		const timer = setTimeout(() => setCopied(false), 2000);
		return () => clearTimeout(timer);
	}, [copied]);

	async function copy() {
		try {
			await navigator.clipboard.writeText(text);
			setCopied(true);
		} catch {
			// Sem https o navegador não deixa copiar: mostra o texto para a pessoa copiar.
			prompt(label, text);
		}
	}

	const Icon = copied ? CheckIcon : CopyIcon;
	return (
		<Button variant={variant} {...rest} onClick={copy}>
			<Icon data-icon="inline-start" />
			<span aria-live="polite">{copied ? "Copiado" : label}</span>
		</Button>
	);
}
