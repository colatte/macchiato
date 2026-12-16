export type Theme = "light" | "dark" | "system";

const YEAR = 365 * 24 * 60 * 60;

/** O servidor já entrega a página com o tema escolhido, para ela não piscar clara ao abrir. */
export function currentTheme(): Theme {
	const given = document.documentElement.dataset.theme;
	return given === "light" || given === "dark" ? given : "system";
}

export function applyTheme(theme: Theme) {
	document.documentElement.dataset.theme = theme;
	document.cookie = `macchiato-tema=${theme}; path=/; max-age=${YEAR}; samesite=strict`;
}
