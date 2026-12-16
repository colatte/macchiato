import { afterEach, expect, test } from "vitest";

import { startPlacing } from "../src/placing.ts";

let stop = () => {};
afterEach(() => stop());

function setup() {
	document.body.innerHTML = `<macchiato-review></macchiato-review><a href="#x">Link</a>`;
	const link = document.querySelector("a") as HTMLElement;
	const host = document.querySelector("macchiato-review") as HTMLElement;
	const placed: unknown[] = [];
	const clicks: string[] = [];
	link.addEventListener("click", () => clicks.push("click"));
	stop = startPlacing({
		host,
		onHover: () => {},
		onCancel: () => {},
		onPlace: (point) => {
			placed.push(point);
			stop();
		},
	});
	const pointer = (type: string, clientX = 10, clientY = 10) =>
		link.dispatchEvent(
			new PointerEvent(type, {
				bubbles: true,
				cancelable: true,
				isPrimary: true,
				clientX,
				clientY,
			}),
		);
	const click = (detail = 1) =>
		link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail }));
	return { placed, clicks, pointer, click };
}

test("marcar um link não aciona o link, por mais que o clique demore", async () => {
	const { placed, clicks, pointer, click } = setup();
	pointer("pointerdown");
	pointer("pointerup");
	expect(placed).toEqual([{ x: 10, y: 10 }]);
	await new Promise((done) => setTimeout(done, 600));
	expect(click()).toBe(false);
	expect(clicks).toEqual([]);
});

test("depois de marcar, o site volta a funcionar", () => {
	const { clicks, pointer, click } = setup();
	pointer("pointerdown");
	pointer("pointerup");
	click();
	pointer("pointerdown");
	click();
	expect(clicks).toEqual(["click"]);
});

test("se o clique do toque não vier, o próximo gesto ou tecla já vale", () => {
	const { clicks, pointer, click } = setup();
	pointer("pointerdown");
	pointer("pointerup");
	click(0);
	expect(clicks).toEqual(["click"]);
});

test("arrastar para rolar a página não marca", () => {
	const { placed, pointer } = setup();
	pointer("pointerdown", 10, 10);
	pointer("pointerup", 10, 60);
	expect(placed).toEqual([]);
});
