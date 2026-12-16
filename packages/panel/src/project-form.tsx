import { CheckIcon, PlusIcon, RefreshCwIcon } from "lucide-react";
import { useRef, useState, type SubmitEvent } from "react";

import {
	AlertDialog,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
	AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
	DialogClose,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import { ApiError, type Details } from "./api.ts";
import { BusyButton } from "./busy-button.tsx";
import type { Project } from "./types.ts";

type Props = {
	project?: Project;
	onSave: (details: Details) => Promise<void>;
	onRenew?: () => Promise<void>;
};

const withProtocol = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

export function ProjectForm({ project, onSave, onRenew }: Props) {
	const [failure, setFailure] = useState<"address" | "connection" | null>(null);
	const address = useRef<HTMLInputElement>(null);
	const [sending, setSending] = useState(false);

	async function save(event: SubmitEvent<HTMLFormElement>) {
		event.preventDefault();
		if (sending) return;
		const data = new FormData(event.currentTarget);
		setSending(true);
		setFailure(null);
		try {
			await onSave({
				name: String(data.get("name")).trim(),
				url: withProtocol(String(data.get("url")).trim()),
			});
		} catch (error) {
			const isRefused = error instanceof ApiError && error.status === 400;
			setFailure(isRefused ? "address" : "connection");
			setSending(false);
			if (isRefused) address.current?.focus();
		}
	}

	return (
		<form onSubmit={save} className="flex flex-col gap-5">
			<DialogHeader>
				<DialogTitle>{project ? "Editar projeto" : "Novo projeto"}</DialogTitle>
				<DialogDescription>
					{project
						? "Corrija o nome ou o endereço do site."
						: "Um projeto por site. O link de revisão sai pronto."}
				</DialogDescription>
			</DialogHeader>
			<Field>
				<FieldLabel htmlFor="project-name">Nome</FieldLabel>
				<Input
					id="project-name"
					name="name"
					required
					maxLength={80}
					autoComplete="off"
					placeholder="Padaria Aurora"
					defaultValue={project?.name}
					className="h-9"
				/>
			</Field>
			<Field data-invalid={failure === "address"}>
				<FieldLabel htmlFor="project-url">Endereço do site</FieldLabel>
				<Input
					ref={address}
					id="project-url"
					name="url"
					required
					maxLength={2000}
					inputMode="url"
					autoComplete="off"
					autoCapitalize="none"
					spellCheck={false}
					placeholder="padaria.com.br"
					defaultValue={project?.url}
					aria-invalid={failure === "address"}
					aria-describedby={failure === "address" ? "project-url-error" : undefined}
					onChange={() => setFailure(null)}
					className="h-9"
				/>
				{failure === "address" && (
					<FieldError id="project-url-error">
						Confira o endereço. Exemplo: padaria.com.br
					</FieldError>
				)}
			</Field>
			{onRenew && <RenewLink onRenew={onRenew} />}
			{failure === "connection" && (
				<FieldError>Não foi possível salvar. Confira a conexão e tente de novo.</FieldError>
			)}
			<DialogFooter>
				<DialogClose asChild>
					<Button variant="ghost" disabled={sending}>
						Cancelar
					</Button>
				</DialogClose>
				<BusyButton type="submit" busy={sending} Icon={project ? CheckIcon : PlusIcon}>
					{project ? "Salvar" : "Criar projeto"}
				</BusyButton>
			</DialogFooter>
		</form>
	);
}

/** Para quando o link caiu na mão errada. Pede confirmação: o cliente certo também perde o acesso. */
function RenewLink({ onRenew }: { onRenew: () => Promise<void> }) {
	const [isOpen, setIsOpen] = useState(false);
	const [step, setStep] = useState<"asking" | "sending" | "failed">("asking");

	function renew() {
		if (step === "sending") return;
		setStep("sending");
		onRenew().catch(() => setStep("failed"));
	}

	return (
		<section
			aria-label="Link de revisão"
			className="flex items-center justify-between gap-4 rounded-xl bg-muted p-3 pl-4"
		>
			<div className="flex flex-col gap-0.5">
				<p className="text-sm font-medium">Link de revisão</p>
				<p className="text-[13px] text-muted-foreground">
					Se ele caiu na mão errada, troque por um novo.
				</p>
			</div>
			<AlertDialog
				open={isOpen}
				onOpenChange={(open) => {
					// O pedido já foi: fechar agora daria a entender que o link foi mantido.
					if (step === "sending") return;
					setIsOpen(open);
					setStep("asking");
				}}
			>
				<AlertDialogTrigger asChild>
					<Button type="button" variant="outline" size="sm">
						Gerar novo link
					</Button>
				</AlertDialogTrigger>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>Trocar o link de revisão?</AlertDialogTitle>
						<AlertDialogDescription>
							O link atual para de funcionar na hora, para todos. Os comentários
							ficam.
						</AlertDialogDescription>
						{step === "failed" && (
							<p role="alert" className="text-sm text-destructive">
								Não foi possível trocar. Confira a conexão e tente de novo.
							</p>
						)}
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel disabled={step === "sending"}>
							Manter o atual
						</AlertDialogCancel>
						<BusyButton
							type="button"
							variant="destructive"
							busy={step === "sending"}
							Icon={RefreshCwIcon}
							onClick={renew}
						>
							Trocar agora
						</BusyButton>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</section>
	);
}
