import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/** O Sonner cria um <style> ao carregar, que a CSP recusa. O mesmo estilo já vai no panel.css. */
const sonnerWithoutStyleTag: Plugin = {
	name: "sonner-without-style-tag",
	transform(code, id) {
		if (!/\/sonner\/dist\/index\.mjs/.test(id)) return;
		const start = "function __insertCSS(code) {";
		if (!code.includes(start)) this.error("O Sonner mudou como injeta o estilo.");
		return { code: code.replace(start, `${start} return;`), map: null };
	},
};

export default defineConfig({
	root: at("."),
	plugins: [react(), tailwindcss(), sonnerWithoutStyleTag],
	resolve: { alias: { "@": at("./src") } },
	build: {
		target: ["es2022", "safari17.5"],
		modulePreload: false,
		// Um arquivo só: quem baixa é o dono do painel, uma vez por versão.
		chunkSizeWarningLimit: 800,
		rolldownOptions: {
			input: at("./src/main.tsx"),
			// O servidor entrega estes dois nomes.
			output: {
				entryFileNames: "panel.js",
				assetFileNames: "panel[extname]",
				codeSplitting: false,
			},
		},
	},
	test: { environment: "happy-dom", setupFiles: ["./test/setup.ts"] },
});
