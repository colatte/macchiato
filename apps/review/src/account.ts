import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

import { z } from "zod";

import { readJson, writeJson } from "./files.ts";

const SESSION_DAYS = 30;
const DAY = 24 * 60 * 60 * 1000;

const saved = z.looseObject({
	name: z.string(),
	salt: z.string(),
	hash: z.string(),
	/** Só o resumo de cada sessão: quem ler o arquivo não entra com ele. */
	sessions: z.array(z.looseObject({ hash: z.string(), expiresAt: z.number() })),
});
type Saved = z.infer<typeof saved>;

const derive = promisify<string, string, number, Buffer>(scrypt);
const hashPassword = (password: string, salt: string) =>
	derive(password.normalize("NFKC"), salt, 64);
const digest = (token: string) => createHash("sha256").update(token).digest("hex");

function isSame(given: string, expected: string) {
	return timingSafeEqual(Buffer.from(digest(given)), Buffer.from(digest(expected)));
}

/**
 * A conta de quem cuida das revisões. Sem conta criada, o servidor mostra um código no terminal:
 * só quem tem acesso a ele cria a senha. Para trocar uma senha perdida, apague o arquivo.
 */
export function openAccount(file: string) {
	let account = readJson<Saved | null>(file, saved, null);
	const code = randomBytes(9).toString("base64url");

	/** Grava antes de valer, como nos comentários. */
	function save(next: Saved) {
		writeJson(file, next);
		account = next;
	}

	function startSession(to: Saved): string {
		const token = randomBytes(32).toString("base64url");
		const sessions = [
			...to.sessions.filter((session) => session.expiresAt > Date.now()),
			{ hash: digest(token), expiresAt: Date.now() + SESSION_DAYS * DAY },
		];
		save({ ...to, sessions });
		return token;
	}

	return {
		code: () => (account ? null : code),
		exists: () => account !== null,
		async create(given: string, name: string, password: string): Promise<string | null> {
			if (account || !isSame(given, code)) return null;
			const salt = randomBytes(16).toString("hex");
			const hash = (await hashPassword(password, salt)).toString("hex");
			// Dois pedidos ao mesmo tempo: vale o primeiro.
			if (account) return null;
			return startSession({ name, salt, hash, sessions: [] });
		},
		async login(password: string): Promise<string | null> {
			if (!account) return null;
			const given = await hashPassword(password, account.salt);
			if (!timingSafeEqual(given, Buffer.from(account.hash, "hex"))) return null;
			return startSession(account);
		},
		/** Nome de quem está na sessão, ou nulo. */
		nameOf(token: string): string | null {
			const hash = digest(token);
			const session = account?.sessions.find((one) => one.hash === hash);
			return account && session && session.expiresAt > Date.now() ? account.name : null;
		},
		logout(token: string) {
			if (!account) return;
			const hash = digest(token);
			const sessions = account.sessions.filter((session) => session.hash !== hash);
			save({ ...account, sessions });
		},
	};
}

export type Account = ReturnType<typeof openAccount>;
