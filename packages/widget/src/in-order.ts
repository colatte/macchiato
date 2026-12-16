/**
 * Rede ruim entrega respostas fora de ordem. Uma resposta só vale se o pedido dela for mais novo que
 * o da última que valeu; senão, apagaria da tela o que acabou de chegar.
 */
export function inOrder<T>(ask: () => Promise<T>, apply: (value: T) => void) {
	let asked = 0;
	let applied = 0;
	return async () => {
		const turn = ++asked;
		const value = await ask();
		if (turn < applied) return;
		applied = turn;
		apply(value);
	};
}
