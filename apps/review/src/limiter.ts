import type { IncomingMessage } from "node:http";

import { HttpError } from "./http.ts";

/**
 * Atrás de um proxy todos chegam com o endereço dele, e o limite de um valeria para todos. Aí a
 * hospedagem informa o endereço de verdade num cabeçalho, que precisa ser um que ela sobrescreva.
 */
function addressOf(request: IncomingMessage, header?: string): string {
	const given = header && request.headers[header.toLowerCase()];
	return String(given || request.socket.remoteAddress);
}

/** Tantas vezes por endereço a cada intervalo; passou disso, 429. */
export function createLimiter(max: number, interval: number, header?: string) {
	const hits = new Map<string, { count: number; until: number }>();

	return (request: IncomingMessage) => {
		const from = addressOf(request, header);
		for (const [address, { until }] of hits) if (until < Date.now()) hits.delete(address);
		const now = hits.get(from) ?? { count: 0, until: Date.now() + interval };
		if (now.count >= max) throw new HttpError(429);
		hits.set(from, { ...now, count: now.count + 1 });
		return { forget: () => void hits.delete(from) };
	};
}

/** Tantas conexões abertas ao mesmo tempo por endereço e por projeto; passou disso, 429. */
export function createSlots(perAddress: number, perProject: number, header?: string) {
	const open = new Map<string, number>();

	return (request: IncomingMessage, projectId: string) => {
		const address = `endereço ${addressOf(request, header)}`;
		const project = `projeto ${projectId}`;
		const used = (name: string) => open.get(name) ?? 0;
		if (used(address) >= perAddress || used(project) >= perProject) throw new HttpError(429);
		for (const name of [address, project]) open.set(name, used(name) + 1);
		return () => {
			for (const name of [address, project]) {
				if (used(name) > 1) open.set(name, used(name) - 1);
				else open.delete(name);
			}
		};
	};
}
