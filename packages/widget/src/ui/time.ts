const relative = new Intl.RelativeTimeFormat("pt-BR", { numeric: "auto" });
const date = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short" });

export function timeAgo(iso: string, now = Date.now()): string {
	const minutes = Math.round((now - new Date(iso).getTime()) / 60_000);
	if (minutes < 1) return "agora";
	if (minutes < 60) return relative.format(-minutes, "minute");
	if (minutes < 24 * 60) return relative.format(-Math.round(minutes / 60), "hour");
	if (minutes < 7 * 24 * 60) return relative.format(-Math.round(minutes / 60 / 24), "day");
	return date.format(new Date(iso));
}
