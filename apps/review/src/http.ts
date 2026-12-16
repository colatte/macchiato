import type { IncomingMessage, ServerResponse } from "node:http";
import { gzip } from "node:zlib";

import type { z } from "zod";

const BODY_LIMIT = 64 * 1024;
const HEARTBEAT = 25_000;
// Cada aviso faz a tela buscar tudo de novo: numa rajada, um por segundo basta.
const PAUSE = 1000;
const WORTH_ZIPPING = 2048;

export class HttpError extends Error {
	readonly status: number;
	constructor(status: number) {
		super(String(status));
		this.status = status;
	}
}

export async function readBody<T>(request: IncomingMessage, schema: z.ZodType<T>): Promise<T> {
	const chunks: Buffer[] = [];
	let size = 0;
	for await (const chunk of request as AsyncIterable<Buffer>) {
		size += chunk.length;
		if (size > BODY_LIMIT) throw new HttpError(413);
		chunks.push(chunk);
	}
	let json: unknown;
	try {
		json = JSON.parse(Buffer.concat(chunks).toString());
	} catch {
		throw new HttpError(400);
	}
	const parsed = schema.safeParse(json);
	if (!parsed.success) throw new HttpError(400);
	return parsed.data;
}

export function send(
	response: ServerResponse,
	status: number,
	type: string,
	body: Buffer | string = "",
) {
	response.writeHead(status, {
		"content-type": type,
		"cache-control": "no-store",
		"x-content-type-options": "nosniff",
	});
	response.end(body);
}

export function sendJson(response: ServerResponse, body: unknown) {
	if (!body) throw new HttpError(404);
	const type = "application/json; charset=utf-8";
	const json = JSON.stringify(body);
	const accepts = /\bgzip\b/.test(String(response.req.headers["accept-encoding"]));
	if (!accepts || json.length < WORTH_ZIPPING) return send(response, 200, type, json);
	gzip(json, (error, zipped) => {
		if (error) return send(response, 200, type, json);
		response.setHeader("content-encoding", "gzip");
		response.setHeader("vary", "accept-encoding");
		send(response, 200, type, zipped);
	});
}

/** Avisa a cada mudança. O sinal periódico impede que um proxy derrube a conexão parada. */
export function stream(response: ServerResponse, subscribe: (listener: () => void) => () => void) {
	response.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store" });
	response.write(": oi\n\n");
	let last = 0;
	let waiting: ReturnType<typeof setTimeout> | undefined;
	const unsubscribe = subscribe(() => {
		waiting ??= setTimeout(
			() => {
				waiting = undefined;
				last = Date.now();
				response.write("data: changed\n\n");
			},
			Math.max(0, last + PAUSE - Date.now()),
		);
	});
	const beat = setInterval(() => response.write(": oi\n\n"), HEARTBEAT);
	response.on("close", () => {
		clearInterval(beat);
		clearTimeout(waiting);
		unsubscribe();
	});
}

type Handler = (
	request: IncomingMessage,
	response: ServerResponse,
	pathname: string,
) => Promise<void> | void;

export function withErrors(handle: Handler) {
	return async (request: IncomingMessage, response: ServerResponse) => {
		try {
			let pathname: string;
			try {
				pathname = decodeURIComponent(new URL(request.url ?? "/", "http://x").pathname);
			} catch {
				throw new HttpError(400);
			}
			await handle(request, response, pathname);
		} catch (error) {
			const status = error instanceof HttpError ? error.status : 500;
			if (status === 500) console.error(error);
			if (response.headersSent) response.end();
			else send(response, status, "text/plain; charset=utf-8", String(status));
		}
	};
}
