import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { afterEach, beforeEach, expect, test } from "vitest";

import { openProjects } from "../src/projects.ts";

const main = fileURLToPath(new URL("../src/main.ts", import.meta.url));

let folder: string;
let running: ChildProcess[];

beforeEach(() => {
	folder = join(mkdtempSync(join(tmpdir(), "macchiato-")), "dados");
	running = [];
});

afterEach(() => {
	for (const server of running) server.kill();
	rmSync(join(folder, ".."), { recursive: true });
});

/** Abre o servidor como o `pnpm start`, e espera ele atender ou desistir. */
function start(addressHeader?: string) {
	const { MACCHIATO_ADDRESS_HEADER: _, ...env } = process.env;
	const server = spawn(process.execPath, [main], {
		env: {
			...env,
			PORT: "0",
			MACCHIATO_DATA: folder,
			...(addressHeader === undefined ? {} : { MACCHIATO_ADDRESS_HEADER: addressHeader }),
		},
	});
	running.push(server);
	return new Promise<{ code: number | null; output: string }>((done) => {
		let output = "";
		const read = (chunk: Buffer) => {
			output += chunk;
			if (output.includes("codigo=")) done({ code: null, output });
		};
		server.stdout.on("data", read);
		server.stderr.on("data", read);
		server.on("close", (code) => done({ code, output }));
	});
}

test("sem saber de onde vem o endereço de quem chama, o servidor não abre", async () => {
	for (const given of [undefined, "", "x real ip"]) {
		const { code, output } = await start(given);
		expect(code).toBe(1);
		expect(output).toContain("MACCHIATO_ADDRESS_HEADER");
	}
	expect(existsSync(folder)).toBe(false);
	for (const given of ["nenhum", "x-real-ip"]) expect((await start(given)).code).toBeNull();
});

test("chave fácil de adivinhar é trocada antes de o servidor atender", async () => {
	const before = openProjects(folder);
	const site = (name: string) => ({ name, url: "http://localhost:4310" });
	const short = before.ensure(site("Curta"), "demo");
	const long = before.ensure(site("Comprida"), "padaria-da-esquina");
	const real = before.add(site("De verdade"));
	const renewed = before.renewKey(before.ensure(site("Já trocada"), "outra").id);

	const { output } = await start("nenhum");
	expect(output).toContain("Curta, Comprida");
	const after = openProjects(folder);
	expect(after.byKey("demo")).toBeNull();
	expect(after.byKey("padaria-da-esquina")).toBeNull();
	expect(after.byKey(real.key)?.id).toBe(real.id);
	expect(after.byKey(renewed?.key ?? "")?.name).toBe("Já trocada");
	// O mesmo projeto, e não um novo: os comentários continuam nele.
	expect(after.ensure(site("Curta"), "demo").id).toBe(short.id);
	const { key } = after.ensure(site("Comprida"), "padaria-da-esquina");
	expect(key).not.toBe(long.key);
	expect(output).not.toContain(key);

	expect((await start("nenhum")).output).not.toContain("Curta");
});
