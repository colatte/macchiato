import { LIMITS } from "./limits.ts";

const SITE = "http://x";

// O que muda a cada visita sem mudar a página: a própria revisão e as marcas de campanha.
const NOISE = /^(revisao|comentario|utm_\w+|gclid|gbraid|wbraid|fbclid|msclkid|_gl)$/;

/** Falso para "//outro.com" e parecidos: começam com barra, mas levam para fora do site. */
export const staysOnSite = (page: string) =>
	page.startsWith("/") && URL.canParse(page, SITE) && new URL(page, SITE).origin === SITE;

/** O endereço que o comentário guarda. Inteiro, para abrir de novo em qualquer hospedagem. */
export function addressOf({ pathname, search, hash }: URL): string {
	const path = pathname.replace(/^\/+/, "/");
	const params = new URLSearchParams(search);
	const noise = [...params.keys()].filter((name) => NOISE.test(name));
	for (const name of noise) params.delete(name);
	const kept = params.toString();
	const query = noise.length === 0 ? search : kept && `?${kept}`;
	// "#pecas" é um lugar da página; "#/pecas" é outra página.
	const route = /^#!?\//.test(hash) ? hash : "";
	const address = path + query + route;
	return address.length > LIMITS.page ? path : address;
}

/** Igual para endereços da mesma página: "/sobre", "/sobre/" e "/sobre.html". */
export function pageKey(page: string): string {
	if (!staysOnSite(page)) return page;
	const { pathname, searchParams, hash } = new URL(page, SITE);
	searchParams.sort();
	const path = pathname.replace(/\/index\.html$|\.html$/, "").replace(/(.)\/$/, "$1") || "/";
	const query = searchParams.toString();
	return path + (query && `?${query}`) + hash;
}
