import "./panel.css";

import { render } from "preact";
import { useCallback, useEffect, useState } from "preact/hooks";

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
			<main class="entry">
				<p role="alert">O servidor não respondeu. Recarregue a página em instantes.</p>
			</main>
		);
	}
	if (!session) return null;
	if (session.state === "in") return <Panel me={session.name} onLeave={leave} />;
	return <Entry key={session.state} state={session.state} onEnter={setSession} />;
}

render(<App />, document.body);
