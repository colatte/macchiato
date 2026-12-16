import { useEffect, useState } from "preact/hooks";

import { addressOf, pageKey } from "../page.ts";

export function useMedia(query: string): boolean {
	const [matches, setMatches] = useState(() => matchMedia(query).matches);
	useEffect(() => {
		const media = matchMedia(query);
		const update = () => setMatches(media.matches);
		update();
		media.addEventListener("change", update);
		return () => media.removeEventListener("change", update);
	}, [query]);
	return matches;
}

/** No iPhone o teclado cobre o que está fixo embaixo; a gaveta sobe por estas medidas. */
export function useKeyboardInset(host: HTMLElement) {
	useEffect(() => {
		const view = window.visualViewport;
		if (!view) return;
		const update = () => {
			// Com a página ampliada pelos dedos a conta não vale.
			const inset = view.scale > 1.05 ? 0 : window.innerHeight - view.height - view.offsetTop;
			host.style.setProperty("--keyboard", `${Math.max(0, Math.round(inset))}px`);
			host.style.setProperty("--visible-top", `${Math.round(view.offsetTop)}px`);
			host.style.setProperty("--visible-height", `${Math.round(view.height)}px`);
		};
		update();
		view.addEventListener("resize", update);
		view.addEventListener("scroll", update);
		return () => {
			view.removeEventListener("resize", update);
			view.removeEventListener("scroll", update);
		};
	}, [host]);
}

const currentPage = () => pageKey(addressOf(new URL(location.href)));

/** A página atual, para comparar com a de cada comentário, inclusive em site que troca de página sem recarregar. */
export function usePage(): string {
	const [page, setPage] = useState(currentPage);
	useEffect(() => {
		const update = () => setPage(currentPage());
		// Trocar de rota sempre mexe no conteúdo, e assim não é preciso alterar o history do site.
		const mutations = new MutationObserver(update);
		mutations.observe(document.body, { childList: true, subtree: true });
		window.addEventListener("popstate", update);
		return () => {
			mutations.disconnect();
			window.removeEventListener("popstate", update);
		};
	}, []);
	return page;
}
