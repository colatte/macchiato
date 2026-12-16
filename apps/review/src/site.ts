import { readFileSync, statSync } from "node:fs";
import { extname, join, sep } from "node:path";

const TYPES: Record<string, string> = {
	".css": "text/css; charset=utf-8",
	".html": "text/html; charset=utf-8",
	".ico": "image/x-icon",
	".jpg": "image/jpeg",
	".js": "text/javascript; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".png": "image/png",
	".svg": "image/svg+xml",
	".txt": "text/plain; charset=utf-8",
	".vcf": "text/vcard; charset=utf-8",
	".webmanifest": "application/manifest+json",
	".webp": "image/webp",
	".woff2": "font/woff2",
	".xml": "application/xml; charset=utf-8",
};

const isFile = (path: string) => statSync(path, { throwIfNoEntry: false })?.isFile() ?? false;

type SiteFile = { status: number; type: string; body: Buffer | string };

function withWidget(html: string, script: string): string {
	const tag = `<script src="${script}" defer></script>`;
	const end = html.lastIndexOf("</body>");
	return end < 0 ? html + tag : html.slice(0, end) + tag + html.slice(end);
}

/** Entrega um site já construído como a hospedagem faria, com o widget colado no HTML. */
export function readSite(root: string, pathname: string, script: string): SiteFile | null {
	const target = join(root, pathname);
	if (target !== root && !target.startsWith(root + sep)) return null;

	const found = [target, `${target}.html`, join(target, "index.html")].find(isFile);
	const notFound = join(root, "404.html");
	const file = found ?? (isFile(notFound) ? notFound : null);
	if (!file) return null;

	const type = TYPES[extname(file)] ?? "application/octet-stream";
	const body = readFileSync(file);
	return {
		status: found ? 200 : 404,
		type,
		body: extname(file) === ".html" ? withWidget(body.toString(), script) : body,
	};
}
