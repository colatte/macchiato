import { fileURLToPath } from "node:url";

import { build, context, type BuildOptions } from "esbuild";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export const scriptFile = at("./dist/panel.js");
export const styleFile = at("./dist/panel.css");

const options: BuildOptions = {
	entryPoints: [at("./src/main.tsx")],
	outfile: scriptFile,
	bundle: true,
	minify: true,
	format: "esm",
	target: ["es2022", "safari17.5"],
	jsx: "automatic",
	jsxImportSource: "preact",
	// A fonte é a do widget, entregue pelo servidor.
	external: ["/__macchiato/*"],
	logLevel: "info",
};

export async function watchPanel() {
	const watcher = await context(options);
	await watcher.rebuild();
	await watcher.watch();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await build(options);
