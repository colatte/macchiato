/** O desenho da tela enquanto os dados chegam. Só aparece se demorar. */
export function Skeleton() {
	return (
		<output class="skeleton" aria-label="Carregando">
			<span class="skeleton-title" />
			<span class="skeleton-bar" />
			{[0, 1, 2, 3, 4].map((index) => (
				<span key={index} class="skeleton-row" />
			))}
		</output>
	);
}
