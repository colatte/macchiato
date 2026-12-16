// Navegação anônima e alguns navegadores embutidos bloqueiam o armazenamento: aí só não lembra.
export function remember(storage: "localStorage" | "sessionStorage", name: string, value: string) {
	try {
		window[storage].setItem(`macchiato:${name}`, value);
	} catch {
		/* sem armazenamento, segue sem lembrar */
	}
}

export function recall(storage: "localStorage" | "sessionStorage", name: string): string {
	try {
		return window[storage].getItem(`macchiato:${name}`) ?? "";
	} catch {
		return "";
	}
}
