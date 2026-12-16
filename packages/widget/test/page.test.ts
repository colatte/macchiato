import { expect, test } from "vitest";

import { LIMITS } from "../src/limits.ts";
import { addressOf, pageKey, staysOnSite } from "../src/page.ts";

const address = (url: string) => addressOf(new URL(url, "https://padaria.com"));

test("o endereço guardado é o que a hospedagem entrega, sem a chave nem marca de campanha", () => {
	expect(address("/contato.html")).toBe("/contato.html");
	expect(address("/sobre/")).toBe("/sobre/");
	expect(address("/?p=12&revisao=segredo&comentario=x&utm_source=email")).toBe("/?p=12");
	expect(address("/?revisao=segredo#/cardapio")).toBe("/#/cardapio");
	expect(address("/cardapio#doces")).toBe("/cardapio");
	expect(addressOf(new URL("https://padaria.com//cardapio"))).toBe("/cardapio");
	expect(address(`/busca?q=${"a".repeat(LIMITS.page)}`)).toBe("/busca");
});

test("a mesma página escrita de outro jeito continua sendo ela; rota e parâmetro separam", () => {
	for (const same of ["/sobre", "/sobre/", "/sobre.html"]) expect(pageKey(same)).toBe("/sobre");
	expect(pageKey("/index.html")).toBe("/");
	expect(pageKey("/?b=2&a=1")).toBe(pageKey("/?a=1&b=2"));
	expect(new Set(["/", "/?p=1", "/?p=2", "/#/a", "/#/b"].map(pageKey)).size).toBe(5);
});

test("endereço que leva para fora do site é reconhecido, escrito como for", () => {
	for (const page of [
		"//outro.com/x",
		"/\\outro.com",
		"/\t/outro.com",
		"//",
		"https://outro.com",
	]) {
		expect(staysOnSite(page), page).toBe(false);
		expect(pageKey(page)).toBe(page);
	}
	expect(staysOnSite("/contato?x=//outro.com")).toBe(true);
});
