import { fileURLToPath } from "node:url";

// Fora do build.ts para o servidor achar os arquivos sem carregar o esbuild.
const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export const widgetFile = at("./dist/widget.js");
export const fontFile = at("./dist/font.woff2");
