/**
 * Folha montada por script passa pela política de segurança (CSP) do site; um <style> só passaria
 * se ela liberasse 'unsafe-inline'. Devolve como tirar.
 */
export function addStyle(to: Document | ShadowRoot, css: string): () => void {
	// Safari antes do 16.4.
	if (!("adoptedStyleSheets" in Document.prototype)) {
		const style = document.createElement("style");
		style.textContent = css;
		(to === document ? document.head : to).append(style);
		return () => style.remove();
	}
	const sheet = new CSSStyleSheet();
	sheet.replaceSync(css);
	to.adoptedStyleSheets = [...to.adoptedStyleSheets, sheet];
	return () => {
		to.adoptedStyleSheets = to.adoptedStyleSheets.filter((one) => one !== sheet);
	};
}
