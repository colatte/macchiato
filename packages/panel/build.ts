import { fileURLToPath } from "node:url";

import { build } from "vite";

const configFile = fileURLToPath(new URL("./vite.config.ts", import.meta.url));

/** Volta depois da primeira montagem; as seguintes acontecem a cada mudança. */
export async function watchPanel() {
	const watcher = await build({
		configFile,
		mode: "development",
		logLevel: "warn",
		build: { watch: {}, emptyOutDir: false },
	});
	if (!("on" in watcher)) return;
	await new Promise<void>((done, fail) => {
		watcher.on("event", (event) => {
			if (event.code === "END") done();
			if (event.code === "ERROR") fail(event.error);
		});
	});
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await build({ configFile });
