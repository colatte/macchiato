import type { LucideIcon } from "lucide-react";
import { useState, type ReactNode } from "react";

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

import { BusyButton } from "./busy-button.tsx";

type Props = {
	/** O botão que abre a pergunta. */
	children: ReactNode;
	title: string;
	text: string;
	/** Rótulo de quem desiste. */
	keep: string;
	action: string;
	Icon: LucideIcon;
	failure: string;
	onConfirm: () => Promise<void>;
};

/** Pergunta antes do que não tem volta. Quem chama fecha a tela em volta quando dá certo. */
export function Confirm({ children, title, text, keep, action, Icon, failure, onConfirm }: Props) {
	const [isOpen, setIsOpen] = useState(false);
	const [step, setStep] = useState<"asking" | "sending" | "failed">("asking");

	function confirm() {
		if (step === "sending") return;
		setStep("sending");
		onConfirm().catch(() => setStep("failed"));
	}

	return (
		<AlertDialog
			open={isOpen}
			onOpenChange={(open) => {
				// O pedido já foi: fechar agora daria a entender que nada mudou.
				if (step === "sending") return;
				setIsOpen(open);
				setStep("asking");
			}}
		>
			<AlertDialogTrigger asChild>{children}</AlertDialogTrigger>
			<AlertDialogContent>
				<AlertDialogHeader>
					<AlertDialogTitle>{title}</AlertDialogTitle>
					<AlertDialogDescription>{text}</AlertDialogDescription>
					{step === "failed" && (
						<p role="alert" className="text-sm text-destructive">
							{failure}
						</p>
					)}
				</AlertDialogHeader>
				<AlertDialogFooter>
					<AlertDialogCancel disabled={step === "sending"}>{keep}</AlertDialogCancel>
					<BusyButton
						type="button"
						variant="destructive"
						busy={step === "sending"}
						Icon={Icon}
						onClick={confirm}
					>
						{action}
					</BusyButton>
				</AlertDialogFooter>
			</AlertDialogContent>
		</AlertDialog>
	);
}
