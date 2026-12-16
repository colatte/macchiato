import "./panel.css";

import { setNonce } from "get-nonce";
import { MotionConfig } from "motion/react";
import { StrictMode, useCallback, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";

import { api, whenExpired } from "./api.ts";
import { Entry } from "./entry.tsx";
import { Panel } from "./panel.tsx";
import { Boundary, Retry, Trouble } from "./trouble.tsx";
import type { Session } from "./types.ts";

function App() {
	const [session, setSession] = useState<Session | null>(null);
	const [failed, setFailed] = useState(false);
	const start = useCallback(
		() =>
			api.session().then(
				(found) => {
					setSession(found);
					setFailed(false);
				},
				() => setFailed(true),
			),
		[],
	);
	useEffect(() => {
		whenExpired(() => setSession({ state: "login" }));
		void start();
	}, [start]);
	const leave = useCallback(() => setSession({ state: "login" }), []);

	if (failed) {
		return (
			<main className="flex min-h-svh">
				<Trouble
					title="O painel não abriu"
					text="O servidor não respondeu. Confira a conexão e tente de novo."
				>
					<Retry onRetry={start} />
				</Trouble>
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
			<MotionConfig reducedMotion="user">
				<Boundary>
					<App />
				</Boundary>
			</MotionConfig>
		</StrictMode>,
	);
}
