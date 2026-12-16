import type { Device } from "../types.ts";

/** Sem o ícone: o widget desenha com Preact, e o painel, com React. */
export function deviceOf({ userAgent, touch }: Device) {
	if (/iPhone|iPod|Android.*Mobile/.test(userAgent))
		return { kind: "phone", label: "Celular" } as const;
	// O iPad se apresenta como Mac; o que o entrega é a tela de toque.
	if (/iPad|Android/.test(userAgent) || (touch && userAgent.includes("Macintosh")))
		return { kind: "tablet", label: "Tablet" } as const;
	return { kind: "computer", label: "Computador" } as const;
}
