import { useEffect, useRef } from "preact/hooks";

/**
 * Uma dica só para o painel inteiro: aparece sobre quem tem `data-tip`. Fica fora da árvore do
 * botão porque o menu lateral corta o que passa da borda.
 */
export function Tips() {
	const tip = useRef<HTMLDivElement>(null);
	useEffect(() => {
		const hide = () => tip.current?.removeAttribute("data-on");
		const show = (event: Event) => {
			const box = tip.current;
			const target = event.target instanceof Element && event.target.closest("[data-tip]");
			if (!box || !target) return hide();
			// No toque e no clique do mouse a dica só atrapalharia.
			if (event.type === "focusin" && !target.matches(":focus-visible")) return hide();
			if (event instanceof PointerEvent && event.pointerType === "touch") return;
			const { left, right, top, bottom, width, height } = target.getBoundingClientRect();
			const isBeside = target.closest(".side") !== null;
			box.textContent = target.getAttribute("data-tip");
			box.dataset.side = isBeside ? "right" : "below";
			const half = box.offsetWidth / 2;
			const middle = Math.min(Math.max(left + width / 2, half + 8), innerWidth - half - 8);
			box.style.left = `${isBeside ? right + 10 : middle}px`;
			box.style.top = `${isBeside ? top + height / 2 : bottom + 8}px`;
			box.dataset.on = "";
		};
		document.addEventListener("pointerover", show);
		document.addEventListener("focusin", show);
		document.addEventListener("pointerdown", hide);
		document.addEventListener("focusout", hide);
		document.addEventListener("scroll", hide, true);
		return () => {
			document.removeEventListener("pointerover", show);
			document.removeEventListener("focusin", show);
			document.removeEventListener("pointerdown", hide);
			document.removeEventListener("focusout", hide);
			document.removeEventListener("scroll", hide, true);
		};
	}, []);
	// O nome do botão já diz o mesmo ao leitor de tela.
	return <div ref={tip} class="floating-tip" aria-hidden="true" />;
}
