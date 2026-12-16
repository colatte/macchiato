import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import type { z } from "zod";

/** Arquivo estragado é erro, nunca vazio: a gravação seguinte apagaria o que ainda dá para salvar. */
export function readJson<T>(file: string, schema: z.ZodType<T>, empty: T): T {
	if (!existsSync(file)) return empty;
	try {
		return schema.parse(JSON.parse(readFileSync(file, "utf8")));
	} catch (cause) {
		throw new Error(`Arquivo de dados ilegível: ${file}`, { cause });
	}
}

export function writeJson(file: string, value: unknown) {
	mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
	// Grava ao lado e troca: uma queda no meio não deixa o arquivo pela metade.
	writeFileSync(`${file}.tmp`, JSON.stringify(value, null, "\t"), { mode: 0o600 });
	renameSync(`${file}.tmp`, file);
}
