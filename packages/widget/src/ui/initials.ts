export function initialsOf(name: string): string {
	// Só palavras: em "Ana (loja)" a segunda inicial é "l", não o parêntese.
	const words = name.match(/[\p{L}\p{N}]+/gu) ?? [];
	return [words[0], words.length > 1 ? words.at(-1) : ""]
		.map((word) => [...(word ?? "")][0] ?? "")
		.join("")
		.toUpperCase();
}
