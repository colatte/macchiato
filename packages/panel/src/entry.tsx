import { motion, MotionConfig } from "motion/react";
import { useState, type SubmitEvent } from "react";

import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

import { api, ApiError } from "./api.ts";
import { Brand } from "./brand.tsx";
import { SMOOTH } from "./motion.ts";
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

	async function enter(event: SubmitEvent<HTMLFormElement>) {
		event.preventDefault();
		if (sending) return;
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
		<MotionConfig reducedMotion="user">
			<main className="flex min-h-svh items-center justify-center p-6">
				<motion.div
					initial={{ opacity: 0, y: 8 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ duration: 0.5, ease: SMOOTH }}
					className="flex w-full max-w-sm flex-col items-center gap-8"
				>
					<Brand />
					<div className="flex w-full flex-col gap-6 rounded-2xl border bg-card p-8 shadow-xs">
						<div className="flex flex-col gap-2">
							<h1 className="text-2xl tracking-[-0.03em]">
								{isSetup ? "Crie o seu acesso" : "Entrar"}
							</h1>
							<p className="text-sm text-muted-foreground">
								{!isSetup
									? "As revisões dos seus sites, num lugar só."
									: code
										? "O nome aparece para o cliente nas suas respostas."
										: "O painel ainda não tem dono. Abra o link com código que o servidor mostrou no terminal."}
							</p>
						</div>
						{(!isSetup || code) && (
							<form onSubmit={enter} className="flex flex-col gap-5">
								{isSetup && (
									<Field>
										<FieldLabel htmlFor="name">Seu nome</FieldLabel>
										<Input
											id="name"
											name="name"
											required
											maxLength={80}
											autoComplete="name"
											className="h-10"
										/>
									</Field>
								)}
								<Field data-invalid={Boolean(failure)}>
									<FieldLabel htmlFor="password">Senha</FieldLabel>
									<Input
										id="password"
										name="password"
										type="password"
										required
										minLength={isSetup ? MIN_PASSWORD : undefined}
										maxLength={200}
										autoComplete={isSetup ? "new-password" : "current-password"}
										aria-invalid={Boolean(failure)}
										className="h-10"
									/>
									{isSetup && (
										<FieldDescription>
											Pelo menos {MIN_PASSWORD} caracteres.
										</FieldDescription>
									)}
									{failure && <FieldError>{failure}</FieldError>}
								</Field>
								<Button type="submit" size="lg" aria-disabled={sending}>
									{sending && <Spinner />}
									{isSetup ? "Criar acesso" : "Entrar"}
								</Button>
							</form>
						)}
					</div>
				</motion.div>
			</main>
		</MotionConfig>
	);
}
