import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { takeKey } from "../src/link.ts";
import { recall } from "../src/memory.ts";

beforeEach(() => {
	sessionStorage.clear();
	history.replaceState({ rota: 1 }, "", "/contato?x=1&revisao=chave&comentario=c1#mapa");
});
afterEach(() => vi.unstubAllGlobals());

const current = () => location.pathname + location.search + location.hash;

test("a chave sai do endereço e vale para o resto da aba, sem mexer no estado do site", () => {
	expect(takeKey()).toMatchObject({ key: "chave", isNew: true });
	expect(current()).toBe("/contato?x=1#mapa");
	expect(history.state).toEqual({ rota: 1 });
	expect(recall("sessionStorage", "open")).toBe("c1");
	expect(takeKey()).toMatchObject({ key: "chave", isNew: false });
});

test("se a revisão não abre, o endereço volta para recarregar, e a chave anterior também", () => {
	sessionStorage.setItem("macchiato:key", "anterior");
	takeKey().restore();
	expect(current()).toBe("/contato?x=1&revisao=chave&comentario=c1#mapa");
	expect(recall("sessionStorage", "key")).toBe("anterior");
	expect(recall("sessionStorage", "open")).toBe("");
});

test("sem armazenamento a chave fica no endereço, que é onde sobrevive a um recarregar", () => {
	vi.stubGlobal("sessionStorage", undefined);
	expect(takeKey()).toMatchObject({ key: "chave", isNew: true });
	expect(current()).toContain("revisao=chave");
});
