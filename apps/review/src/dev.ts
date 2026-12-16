import { statSync } from "node:fs";
import { createServer, type RequestListener } from "node:http";
import { networkInterfaces } from "node:os";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { watchPanel } from "@repo/panel/build";
import { watchWidget } from "@repo/widget/build";

import { createPreview } from "./preview.ts";
import { openServer } from "./server.ts";

const PANEL_PORT = 4300;
const SITE_PORT = 4310;
const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const { values } = parseArgs({
	// `pnpm dev -- --site x` entrega o "--" junto
	args: process.argv.slice(2).filter((arg) => arg !== "--"),
	options: { site: { type: "string", multiple: true, default: [] } },
});

const sites = [
	{ key: "demo", folder: at("../demo-site") },
	...values.site.map((given) => {
		const [, key = "", path = ""] = /^([\w-]+)=(.+)$/.exec(given) ?? [];
		// O pnpm roda o script dentro de apps/review; o caminho vem de onde a pessoa digitou.
		const folder = resolve(process.env.INIT_CWD ?? process.cwd(), path);
		if (!key || !statSync(folder, { throwIfNoEntry: false })?.isDirectory()) {
			console.error(`Use --site nome=pasta, com uma pasta que exista: ${given}`);
			process.exit(1);
		}
		return { key, folder };
	}),
];

await Promise.all([watchWidget(), watchPanel()]);

const { account, projects, review, panel } = openServer(
	process.env.MACCHIATO_DATA ?? at("../.data"),
);
const listen = (handler: RequestListener, port: number) =>
	new Promise<void>((done) => createServer(handler).listen(port, "0.0.0.0", done));

const [address = "localhost"] = Object.values(networkInterfaces())
	.flatMap((list) => list ?? [])
	.filter((one) => one.family === "IPv4" && !one.internal)
	.map((one) => one.address);

const code = account.code();
await listen(panel, PANEL_PORT);
console.info(`\nPainel   http://localhost:${PANEL_PORT}/${code ? `?codigo=${code}` : ""}`);

for (const [index, { key, folder }] of sites.entries()) {
	const port = SITE_PORT + index;
	const name = key === "demo" ? "Barro Azul" : key.replace(/^./, (one) => one.toUpperCase());
	const project = projects.ensure({ name, url: `http://localhost:${port}` }, key);
	if (project.url !== `http://localhost:${port}`) {
		projects.edit(project.id, { name: project.name, url: `http://localhost:${port}` });
	}
	await listen(createPreview(folder, review), port);
	console.info(`${key.padEnd(8)} http://${address}:${port}/?revisao=${project.key}`);
}
