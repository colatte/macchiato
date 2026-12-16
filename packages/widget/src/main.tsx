import { render, type ComponentChild } from "preact";

import { createApi } from "./api.ts";
import { recall, remember } from "./memory.ts";
import pieces from "./pieces.css";
import styles from "./styles.css";
import { App } from "./ui/app.tsx";
import { Unavailable } from "./ui/unavailable.tsx";

const script = document.currentScript as HTMLScriptElement | null;

function mount(content: (host: HTMLElement) => ComponentChild) {
	const host = document.createElement("macchiato-review");
	host.lang = "pt-BR";
	const root = host.attachShadow({ mode: "open" });
	const sheet = document.createElement("style");
	sheet.textContent = pieces + styles;
	const inner = document.createElement("div");
	root.append(sheet, inner);
	// Fonte declarada no documento: @font-face dentro de shadow DOM não vale. Só baixa com a revisão aberta.
	const file = new URL("font.woff2", script?.src).href;
	const font = new FontFace("Macchiato", `url("${file}") format("woff2")`, {
		weight: "100 900",
		display: "swap",
	});
	document.fonts.add(font);
	// Fora do body: um body com position ou transform não desloca os pins.
	document.documentElement.append(host);
	render(content(host), inner);
}

async function start() {
	// Quem abre o site sem o link da revisão não vê nada. A chave vale só para esta aba.
	const address = new URLSearchParams(location.search);
	const given = address.get("revisao");
	const key = given || recall("sessionStorage", "key");
	if (!key || !script || document.querySelector("macchiato-review")) return;

	const api = createApi(new URL(".", script.src).href, key);
	const comments = await api.list().catch(() => null);
	if (comments) {
		remember("sessionStorage", "key", key);
		// Vindo do painel: a conversa abre assim que o pin tiver lugar.
		const wanted = address.get("comentario");
		if (wanted) remember("sessionStorage", "open", wanted);
		mount((host) => <App api={api} host={host} initial={comments} />);
	} else if (given) {
		mount((host) => <Unavailable onClose={() => host.remove()} />);
	}
}

void start();
