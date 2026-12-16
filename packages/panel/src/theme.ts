export type Theme = "light" | "dark" | "system";

const YEAR = 365 * 24 * 60 * 60;

/** O servidor já entrega a página com o tema escolhido, para ela não piscar clara ao abrir. */
const scheme = () => document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');

export function currentTheme(): Theme {
	const given = scheme()?.content;
	return given === "light" || given === "dark" ? given : "system";
}

/** As cores usam light-dark(): basta dizer ao navegador qual dos dois vale. */
export function applyTheme(theme: Theme) {
	const meta = scheme();
	if (meta) meta.content = theme === "system" ? "light dark" : theme;
	document.cookie = `macchiato-tema=${theme}; path=/; max-age=${YEAR}; samesite=strict`;
}
