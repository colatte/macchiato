import { copyFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { build, context, type BuildOptions } from "esbuild";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export const widgetFile = at("./dist/widget.js");
export const fontFile = at("./dist/font.woff2");

function copyFont() {
	mkdirSync(at("./dist"), { recursive: true });
	const font = "@fontsource-variable/geist/files/geist-latin-wght-normal.woff2";
	copyFileSync(fileURLToPath(import.meta.resolve(font)), fontFile);
}

const options: BuildOptions = {
	entryPoints: [at("./src/main.tsx")],
	outfile: widgetFile,
	bundle: true,
	minify: true,
	format: "iife",
	target: ["es2022", "safari16"],
	jsx: "automatic",
	jsxImportSource: "preact",
	loader: { ".css": "text" },
	logLevel: "info",
};

export async function watchWidget() {
	copyFont();
	const watcher = await context(options);
	await watcher.rebuild();
	await watcher.watch();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	copyFont();
	await build(options);
}
