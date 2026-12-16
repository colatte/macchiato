import { createServer } from "node:http";
import { resolve } from "node:path";

import { openServer } from "./server.ts";

const port = Number(process.env.PORT ?? 4300);
const { account, panel } = openServer(
	resolve(process.env.MACCHIATO_DATA ?? ".data"),
	process.env.MACCHIATO_ADDRESS_HEADER,
);

createServer(panel).listen(port, "0.0.0.0", () => {
	console.info(`Macchiato na porta ${port}`);
	const code = account.code();
	if (code) console.info(`Para criar a senha, abra /?codigo=${code}`);
});
