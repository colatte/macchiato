import { afterEach, expect, test, vi } from "vitest";

import * as anchors from "../src/anchor.ts";
import { createTracker, type Spot } from "../src/tracker.ts";

const COST = 20;
const searches = vi.hoisted(() => ({ count: 0 }));

vi.mock("../src/anchor.ts", async (load) => {
	const real = await load<typeof anchors>();
	return {
		...real,
		// Página grande: cada busca ocupa o navegador por um tempo.
		find: (...args: Parameters<typeof real.find>) => {
			searches.count++;
			const end = performance.now() + COST;
			while (performance.now() < end);
			return real.find(...args);
		},
	};
});

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

afterEach(() => {
	document.body.innerHTML = "";
});

test("texto que muda sem parar não ocupa a página com buscas, e a última mudança vale", async () => {
	document.body.innerHTML = `<p id="relogio">0</p><h2>Visite o ateliê</h2>`;
	const title = document.querySelector("h2") as HTMLElement;
	const clock = document.querySelector("p") as HTMLElement;
	const host = document.createElement("div");
	const layer = document.createElement("div");
	document.documentElement.append(host);
	let spots = new Map<string, Spot>();
	const tracker = createTracker(host, layer, (next) => (spots = next));
	tracker.pin([{ id: "a", anchor: anchors.describe(title, 0.5, 0.5) }]);
	await wait(50);
	expect(tracker.elementOf("a")).toBe(title);

	searches.count = 0;
	const start = performance.now();
	for (let i = 1; performance.now() - start < 600; i++) {
		clock.textContent = String(i);
		await wait(5);
	}
	expect((searches.count * COST) / (performance.now() - start)).toBeLessThan(0.25);

	title.remove();
	await wait(400);
	expect(spots.get("a")?.status).toBe("lost");
});
