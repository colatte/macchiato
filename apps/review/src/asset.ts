import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { gzipSync } from "node:zlib";

/** Lê de novo só quando o arquivo muda: o widget é pedido a cada página do site do cliente. */
export function openAsset(file: string): () => Buffer {
	let body = Buffer.alloc(0);
	let readAt = -1;
	return () => {
		const { mtimeMs } = statSync(file);
		if (mtimeMs !== readAt) body = readFileSync(file);
		readAt = mtimeMs;
		return body;
	};
}

const prepared = new WeakMap<Buffer, { etag: string; gzip: Buffer }>();

function prepare(body: Buffer) {
	const known = prepared.get(body);
	if (known) return known;
	const hash = createHash("sha256").update(body).digest("base64url").slice(0, 22);
	const made = { etag: `W/"${hash}"`, gzip: gzipSync(body) };
	prepared.set(body, made);
	return made;
}

/** O navegador guarda, mas pergunta antes de usar: versão nova vale na hora, a mesma não viaja. */
export function sendAsset(
	request: IncomingMessage,
	response: ServerResponse,
	type: string,
	body: Buffer,
) {
	const { etag, gzip } = prepare(body);
	const headers = {
		"content-type": type,
		"cache-control": "no-cache",
		"x-content-type-options": "nosniff",
		vary: "accept-encoding",
		etag,
	};
	if (request.headers["if-none-match"] === etag) {
		response.writeHead(304, headers);
		response.end();
		return;
	}
	// A fonte já é comprimida.
	const isSmaller = gzip.length < body.length * 0.9;
	const accepts = /\bgzip\b/.test(String(request.headers["accept-encoding"]));
	if (isSmaller && accepts) {
		response.writeHead(200, { ...headers, "content-encoding": "gzip" });
		response.end(gzip);
		return;
	}
	response.writeHead(200, headers);
	response.end(body);
}
