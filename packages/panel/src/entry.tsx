import { useState } from "preact/hooks";

import { api, ApiError } from "./api.ts";
import { Brand } from "./brand.tsx";
import { navigate, useRoute } from "./route.tsx";
import type { Session } from "./types.ts";

type Props = { state: "setup" | "login"; onEnter: (session: Session) => void };

const MIN_PASSWORD = 10;

function reasonOf(error: unknown, state: Props["state"]): string {
	const status = error instanceof ApiError ? error.status : 0;
	if (status === 429) return "Muitas tentativas. Espere 15 minutos e tente de novo.";
	if (status === 403 && state === "login") return "Senha incorreta.";
	if (status === 403) return "Este código não vale mais. Use o link que o servidor mostrou.";
	return "Não foi possível entrar. Confira a conexão e tente de novo.";
}

export function Entry({ state, onEnter }: Props) {
	const code = useRoute().searchParams.get("codigo") ?? "";
	const [failure, setFailure] = useState("");
	const [sending, setSending] = useState(false);
	const isSetup = state === "setup";

	async function enter(event: SubmitEvent) {
		event.preventDefault();
		if (sending || !(event.currentTarget instanceof HTMLFormElement)) return;
		const data = new FormData(event.currentTarget);
		const password = String(data.get("password"));
		setSending(true);
		setFailure("");
		try {
			const session = isSetup
				? await api.setup(code, String(data.get("name")).trim(), password)
				: await api.login(password);
			if (code) navigate("/", { replace: true });
			onEnter(session);
		} catch (error) {
			setFailure(reasonOf(error, state));
			setSending(false);
		}
	}

	return (
		<main class="entry">
			<Brand />
			<div class="entry-card">
				<h1>{isSetup ? "Crie o seu acesso" : "Entrar"}</h1>
				{isSetup && !code ? (
					<p>
						O painel ainda não tem dono. Abra o link com código que o servidor mostrou
						no terminal.
					</p>
				) : (
					<>
						<p>
							{isSetup
								? "O nome aparece para o cliente nas suas respostas."
								: "As revisões dos seus sites, num lugar só."}
						</p>
						<form onSubmit={enter}>
							{isSetup && (
								<label class="input">
									Seu nome
									<input
										name="name"
										required
										maxLength={80}
										autoComplete="name"
									/>
								</label>
							)}
							<label class="input">
								Senha
								<input
									name="password"
									type="password"
									required
									minLength={isSetup ? MIN_PASSWORD : undefined}
									maxLength={200}
									autoComplete={isSetup ? "new-password" : "current-password"}
								/>
								{isSetup && <small>Pelo menos {MIN_PASSWORD} caracteres.</small>}
							</label>
							{failure && (
								<p class="failure" role="alert">
									{failure}
								</p>
							)}
							<button
								type="submit"
								class="button primary"
								data-sending={sending}
								aria-disabled={sending}
							>
								{isSetup ? "Criar acesso" : "Entrar"}
							</button>
						</form>
					</>
				)}
			</div>
		</main>
	);
}
