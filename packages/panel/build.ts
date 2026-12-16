import { fileURLToPath } from "node:url";

import { build, context, type BuildOptions } from "esbuild";

import { scriptFile } from "./paths.ts";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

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
