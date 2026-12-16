import "./panel.css";

import { setNonce } from "get-nonce";
import { StrictMode, useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import { api, whenExpired } from "./api.ts";
import { Entry } from "./entry.tsx";
import { Panel } from "./panel.tsx";
import type { Session } from "./types.ts";

function App() {
	const [session, setSession] = useState<Session | null>(null);
	const [failed, setFailed] = useState(false);
	useEffect(() => {
		whenExpired(() => setSession({ state: "login" }));
		api.session().then(setSession, () => setFailed(true));
	}, []);
	const leave = useCallback(() => setSession({ state: "login" }), []);

	if (failed) {
		return (
			<main className="grid min-h-svh place-items-center p-6 text-muted-foreground">
				<p role="alert">O servidor não respondeu. Recarregue a página em instantes.</p>
			</main>
		);
	}
	if (!session) return null;
	if (session.state === "in") return <Panel me={session.name} onLeave={leave} />;
	return <Entry key={session.state} state={session.state} onEnter={setSession} />;
}

// O Radix usa o nonce no <style> que trava a rolagem atrás de uma janela.
setNonce(document.querySelector<HTMLMetaElement>('meta[name="style-nonce"]')?.nonce ?? "");

const root = document.getElementById("root");
if (root) {
	createRoot(root).render(
		<StrictMode>
			<App />
		</StrictMode>,
	);
}
