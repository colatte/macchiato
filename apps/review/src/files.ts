import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

export function readJson<T>(file: string, empty: T): T {
	return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : empty;
}

export function writeJson(file: string, value: unknown) {
	mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
	// Grava ao lado e troca: uma queda no meio não deixa o arquivo pela metade.
	writeFileSync(`${file}.tmp`, JSON.stringify(value, null, "\t"), { mode: 0o600 });
	renameSync(`${file}.tmp`, file);
}
