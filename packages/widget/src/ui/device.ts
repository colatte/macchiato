import { Monitor, Smartphone, Tablet } from "lucide-preact";

import type { Device } from "../types.ts";

export function deviceOf({ userAgent, touch }: Device) {
	if (/iPhone|iPod|Android.*Mobile/.test(userAgent))
		return { Icon: Smartphone, label: "Celular" };
	// O iPad se apresenta como Mac; o que o entrega é a tela de toque.
	if (/iPad|Android/.test(userAgent) || (touch && userAgent.includes("Macintosh")))
		return { Icon: Tablet, label: "Tablet" };
	return { Icon: Monitor, label: "Computador" };
}
