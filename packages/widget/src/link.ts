import { recall, remember } from "./memory.ts";

type Taken = {
	key: string;
	/** Veio no endereço agora, e não de uma página anterior desta aba. */
	isNew: boolean;
	/** Devolve o endereço, para recarregar a página tentar de novo. */
	restore: () => void;
};

/**
 * A chave do link passa para a memória da aba e sai do endereço: ali, as ferramentas de medição do
 * site a guardariam, e ela é a única proteção do lado do cliente.
 */
export function takeKey(): Taken {
	const before = location.href;
	const address = new URL(before);
	const given = address.searchParams.get("revisao");
	const known = recall("sessionStorage", "key");
	if (!given) return { key: known, isNew: false, restore: () => {} };

	remember("sessionStorage", "key", given);
	// Vindo do painel: a conversa abre assim que o pin tiver lugar.
	const wanted = address.searchParams.get("comentario");
	if (wanted) remember("sessionStorage", "open", wanted);
	// Sem armazenamento, o endereço é o único lugar em que a chave sobrevive a um recarregar.
	if (recall("sessionStorage", "key") !== given) {
		return { key: given, isNew: true, restore: () => {} };
	}

	address.searchParams.delete("revisao");
	address.searchParams.delete("comentario");
	history.replaceState(history.state, "", address);
	return {
		key: given,
		isNew: true,
		restore() {
			remember("sessionStorage", "key", known);
			remember("sessionStorage", "open", "");
			// O site pode ter trocado de página enquanto a resposta não vinha.
			if (location.href === address.href) history.replaceState(history.state, "", before);
		},
	};
}
