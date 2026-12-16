export function Avatar({ name }: { name: string }) {
	// Só palavras: em "Ana (loja)" a segunda inicial é "l", não o parêntese.
	const words = name.match(/[\p{L}\p{N}]+/gu) ?? [];
	const initials = [words[0], words.length > 1 ? words.at(-1) : ""]
		.map((word) => [...(word ?? "")][0] ?? "")
		.join("")
		.toUpperCase();
	return (
		<span class="avatar" aria-hidden="true">
			{initials}
		</span>
	);
}
