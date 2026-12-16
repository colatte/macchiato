// O happy-dom não tem document.fonts, que todo navegador atendido tem.
Object.defineProperty(document, "fonts", { value: new EventTarget() });
