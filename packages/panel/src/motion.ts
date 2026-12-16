export const SMOOTH = [0.22, 1, 0.36, 1] as const;

/** Entra subindo de leve. Usada em grupo, cada peça um pouco depois da anterior. */
export const RISE = {
	out: { opacity: 0, y: 8 },
	in: { opacity: 1, y: 0, transition: { duration: 0.35, ease: SMOOTH } },
};
