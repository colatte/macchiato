import { useSyncExternalStore, type ComponentProps } from "react";

const CHANGED = "macchiato:route";

export function navigate(to: string, { replace = false } = {}) {
	history[replace ? "replaceState" : "pushState"](null, "", to);
	dispatchEvent(new Event(CHANGED));
}

function subscribe(update: () => void) {
	addEventListener("popstate", update);
	addEventListener(CHANGED, update);
	return () => {
		removeEventListener("popstate", update);
		removeEventListener(CHANGED, update);
	};
}

export const useRoute = () => new URL(useSyncExternalStore(subscribe, () => location.href));

/** O endereço atual com parâmetros trocados; nulo tira o parâmetro. */
export function withParams(url: URL, changes: Record<string, string | null>): string {
	const next = new URL(url);
	for (const [name, value] of Object.entries(changes)) {
		if (value) next.searchParams.set(name, value);
		else next.searchParams.delete(name);
	}
	return next.pathname + next.search;
}

/** Link de verdade (abre em outra aba, copia), que no clique simples troca de tela sem recarregar. */
export function Link({ href, onClick, children, ...rest }: ComponentProps<"a"> & { href: string }) {
	return (
		<a
			{...rest}
			href={href}
			onClick={(event) => {
				onClick?.(event);
				if (event.defaultPrevented) return;
				if (event.button || event.metaKey || event.ctrlKey || event.shiftKey) return;
				event.preventDefault();
				navigate(href);
			}}
		>
			{children}
		</a>
	);
}
