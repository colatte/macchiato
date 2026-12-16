import type { ComponentChildren, JSX } from "preact";
import { useEffect, useState } from "preact/hooks";

const CHANGED = "macchiato:route";

export function navigate(to: string, { replace = false } = {}) {
	history[replace ? "replaceState" : "pushState"](null, "", to);
	dispatchEvent(new Event(CHANGED));
}

export function useRoute() {
	const [href, setHref] = useState(() => location.href);
	useEffect(() => {
		const update = () => setHref(location.href);
		addEventListener("popstate", update);
		addEventListener(CHANGED, update);
		return () => {
			removeEventListener("popstate", update);
			removeEventListener(CHANGED, update);
		};
	}, []);
	return new URL(href);
}

/** O endereço atual com parâmetros trocados; nulo tira o parâmetro. */
export function withParams(url: URL, changes: Record<string, string | null>): string {
	const next = new URL(url);
	for (const [name, value] of Object.entries(changes)) {
		if (value) next.searchParams.set(name, value);
		else next.searchParams.delete(name);
	}
	return next.pathname + next.search;
}

type LinkProps = Omit<JSX.IntrinsicElements["a"], "href"> & {
	href: string;
	children: ComponentChildren;
};

/** Link de verdade (abre em outra aba, copia), que no clique simples troca de tela sem recarregar. */
export function Link({ href, onClick, children, ...rest }: LinkProps) {
	return (
		<a
			{...rest}
			href={href}
			onClick={(event) => {
				if (event.button || event.metaKey || event.ctrlKey || event.shiftKey) return;
				event.preventDefault();
				navigate(href);
				onClick?.(event);
			}}
		>
			{children}
		</a>
	);
}
