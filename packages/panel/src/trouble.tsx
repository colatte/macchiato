import { RotateCwIcon } from "lucide-react";
import { Component, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";

import { BusyButton } from "./busy-button.tsx";

type TroubleProps = { title: string; text: string; children: ReactNode };

/** No lugar da tela que não pôde aparecer: o que houve e como sair dali. */
export function Trouble({ title, text, children }: TroubleProps) {
	return (
		<div className="m-auto flex max-w-sm flex-col items-center gap-6 p-6 text-center">
			<div role="alert" className="flex flex-col gap-2">
				<h1 className="text-2xl tracking-[-0.03em]">{title}</h1>
				<p className="text-[15px] text-muted-foreground">{text}</p>
			</div>
			<div className="flex flex-wrap justify-center gap-2">{children}</div>
		</div>
	);
}

/** `onRetry` não rejeita: quem chama mostra o resultado. */
export function Retry({ onRetry }: { onRetry: () => Promise<void> }) {
	const [busy, setBusy] = useState(false);
	function retry() {
		if (busy) return;
		setBusy(true);
		void onRetry().finally(() => setBusy(false));
	}
	return (
		<BusyButton busy={busy} Icon={RotateCwIcon} onClick={retry}>
			Tentar de novo
		</BusyButton>
	);
}

/** Sem isto, um erro em qualquer componente apaga a página inteira. */
export class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
	override state = { failed: false };

	static getDerivedStateFromError() {
		return { failed: true };
	}

	override render() {
		if (!this.state.failed) return this.props.children;
		return (
			<main className="flex min-h-svh">
				<Trouble
					title="Algo deu errado"
					text="O painel não conseguiu mostrar esta tela. Nada do que foi salvo se perdeu."
				>
					<Button onClick={() => location.reload()}>
						<RotateCwIcon data-icon="inline-start" />
						Recarregar
					</Button>
					<Button variant="outline" asChild>
						<a href="/">Ir para o início</a>
					</Button>
				</Trouble>
			</main>
		);
	}
}
