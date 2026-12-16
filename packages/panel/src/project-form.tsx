import { X } from "lucide-preact";
import { useState } from "preact/hooks";

import { ApiError, type Details } from "./api.ts";
import type { Project } from "./types.ts";

type Props = {
	project?: Project;
	onSave: (details: Details) => Promise<void>;
	onRenew: () => Promise<void>;
	onClose: () => void;
};

const withProtocol = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

export function ProjectForm({ project, onSave, onRenew, onClose }: Props) {
	const [failure, setFailure] = useState("");
	const [sending, setSending] = useState(false);

	async function save(event: SubmitEvent) {
		event.preventDefault();
		if (sending || !(event.currentTarget instanceof HTMLFormElement)) return;
		const data = new FormData(event.currentTarget);
		setSending(true);
		setFailure("");
		try {
			await onSave({
				name: String(data.get("name")).trim(),
				url: withProtocol(String(data.get("url")).trim()),
			});
		} catch (error) {
			const isRefused = error instanceof ApiError && error.status === 400;
			setFailure(
				isRefused
					? "Confira o endereço. Exemplo: padaria.com.br"
					: "Não foi possível salvar. Confira a conexão e tente de novo.",
			);
			setSending(false);
		}
	}

	return (
		<form class="project-form" onSubmit={save}>
			<header>
				<h2>{project ? "Editar projeto" : "Novo projeto"}</h2>
				<button type="button" class="icon" aria-label="Fechar" onClick={onClose}>
					<X size={18} aria-hidden="true" />
				</button>
			</header>
			<label class="input">
				Nome
				<input
					name="name"
					required
					maxLength={80}
					autoComplete="off"
					placeholder="Padaria Aurora"
					defaultValue={project?.name}
				/>
			</label>
			<label class="input">
				Endereço do site
				<input
					name="url"
					required
					maxLength={2000}
					inputMode="url"
					autoComplete="off"
					autoCapitalize="none"
					spellcheck={false}
					placeholder="padaria.com.br"
					defaultValue={project?.url}
				/>
			</label>
			{project && <RenewLink onRenew={onRenew} />}
			{failure && (
				<p class="failure" role="alert">
					{failure}
				</p>
			)}
			<footer>
				<button type="button" class="button quiet" onClick={onClose}>
					Cancelar
				</button>
				<button
					type="submit"
					class="button primary"
					data-sending={sending}
					aria-disabled={sending}
				>
					{project ? "Salvar" : "Criar projeto"}
				</button>
			</footer>
		</form>
	);
}

/** Para quando o link caiu na mão errada. Em dois passos: o cliente certo também perde o acesso. */
function RenewLink({ onRenew }: { onRenew: () => Promise<void> }) {
	const [step, setStep] = useState<"idle" | "asking" | "sending" | "failed">("idle");

	function renew() {
		if (step === "sending") return;
		setStep("sending");
		onRenew().catch(() => setStep("failed"));
	}

	return (
		<section class="renew" aria-label="Link de revisão">
			<p>
				<b>Link de revisão</b>
				<small aria-live="polite">
					{step === "idle"
						? "Se ele caiu na mão errada, troque por um novo."
						: step === "failed"
							? "Não foi possível trocar. Confira a conexão e tente de novo."
							: "O link atual para de funcionar na hora, para todos. Os comentários ficam."}
				</small>
			</p>
			{step === "idle" ? (
				<button type="button" class="button" onClick={() => setStep("asking")}>
					Gerar novo link
				</button>
			) : (
				<div>
					<button type="button" class="button quiet" onClick={() => setStep("idle")}>
						Manter o atual
					</button>
					<button
						type="button"
						class="button danger"
						aria-disabled={step === "sending"}
						onClick={renew}
					>
						Trocar agora
					</button>
				</div>
			)}
		</section>
	);
}
