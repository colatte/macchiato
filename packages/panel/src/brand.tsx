/** A gota do pin, com a ponta embaixo, à esquerda. */
export function Drop() {
	return (
		<span
			aria-hidden="true"
			className="grid size-6 shrink-0 place-items-center rounded-full rounded-bl-[5px] bg-foreground after:size-2 after:rounded-full after:bg-amber"
		/>
	);
}

export function Brand() {
	return (
		<span className="flex items-center gap-2.5 text-[17px] font-semibold tracking-[-0.03em] text-foreground">
			<Drop />
			Macchiato
		</span>
	);
}
