/** Tamanhos que o widget respeita ao descrever um ponto e o servidor confere ao receber. */
export const LIMITS = {
	author: 80,
	message: 4000,
	page: 2000,
	pageTitle: 300,
	userAgent: 500,
	tag: 100,
	id: 200,
	ref: 200,
	text: 200,
	path: 200,
	neighbors: 4,
	word: 24,
} as const;
