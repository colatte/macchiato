import { createServer } from "node:http";
import { resolve } from "node:path";

import { openServer } from "./server.ts";

const port = Number(process.env.PORT ?? 4300);

// Sem resposta não abre: com proxy na frente e sem saber disso, um estranho tranca o login de todos.
const given = process.env.MACCHIATO_ADDRESS_HEADER ?? "";
if (!/^[\w-]+$/.test(given)) {
	console.error(
		[
			"Falta preencher MACCHIATO_ADDRESS_HEADER, que diz de onde vem o endereço de quem chama:",
			"  hospedagem com proxy na frente   o nome do cabeçalho em que ela informa esse endereço",
			"  sem proxy, ou nesta máquina      nenhum",
		].join("\n"),
	);
	process.exit(1);
}
const addressHeader = given === "nenhum" ? undefined : given;

const { account, projects, panel } = openServer(
	resolve(process.env.MACCHIATO_DATA ?? ".data"),
	addressHeader,
);

const renewed = projects.renewGuessable();
if (renewed.length > 0) {
	console.info(
		`Link de revisão trocado, porque era fácil de adivinhar: ${renewed.join(", ")}.\nCopie o novo no painel.`,
	);
}

// Num contêiner o processo é o primeiro, e o primeiro ignora o pedido de desligar se não o tratar.
// Sair na hora não perde nada: cada gravação termina antes da resposta.
process.on("SIGTERM", () => process.exit(0));

createServer(panel).listen(port, "0.0.0.0", () => {
	console.info(`Macchiato na porta ${port}`);
	const code = account.code();
	if (code) console.info(`Para criar a senha, abra /?codigo=${code}`);
});
