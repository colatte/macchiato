import { fileURLToPath } from "node:url";

// Fora do build.ts para o servidor achar os arquivos sem carregar o esbuild.
const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export const scriptFile = at("./dist/panel.js");
export const styleFile = at("./dist/panel.css");
