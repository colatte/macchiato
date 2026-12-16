import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { createApi } from "../src/api.ts";

class FakeEvents extends EventTarget {
	static readonly CLOSED = 2;
	static opened: FakeEvents[] = [];
	readyState = 1;
	constructor() {
		super();
		FakeEvents.opened.push(this);
	}
	close() {
		this.readyState = FakeEvents.CLOSED;
	}
	fail(readyState: number) {
		this.readyState = readyState;
		this.dispatchEvent(new Event("error"));
	}
}

beforeEach(() => {
	FakeEvents.opened = [];
	vi.useFakeTimers();
	vi.stubGlobal("EventSource", FakeEvents);
});

afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

test("recusado pelo servidor, o navegador desiste; o widget tenta de novo mais tarde", () => {
	const stop = createApi("http://x/", "chave").watch(() => {});
	// Queda comum: o próprio navegador reconecta.
	FakeEvents.opened[0]?.fail(0);
	vi.advanceTimersByTime(120_000);
	expect(FakeEvents.opened).toHaveLength(1);

	FakeEvents.opened[0]?.fail(FakeEvents.CLOSED);
	vi.advanceTimersByTime(59_000);
	expect(FakeEvents.opened).toHaveLength(1);
	vi.advanceTimersByTime(1000);
	expect(FakeEvents.opened).toHaveLength(2);

	FakeEvents.opened[1]?.fail(FakeEvents.CLOSED);
	stop();
	vi.advanceTimersByTime(120_000);
	expect(FakeEvents.opened).toHaveLength(2);
});
