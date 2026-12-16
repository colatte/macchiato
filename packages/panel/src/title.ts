import { useEffect } from "react";

/** O nome da tela na aba e no histórico do navegador, com as não lidas na frente. */
export function useTitle(page: string, unread = 0) {
	useEffect(() => {
		const name = page ? `${page} · Macchiato` : "Macchiato";
		document.title = unread ? `(${unread}) ${name}` : name;
	}, [page, unread]);
}
