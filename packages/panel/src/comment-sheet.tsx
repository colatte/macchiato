import { ArrowUpRightIcon } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";

import { deviceOf } from "@repo/widget/ui/device.ts";

import { Button } from "@/components/ui/button";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@/components/ui/sheet";

import { reviewLink, rowId, stageOf } from "./comments.ts";
import { Messages, Reply } from "./conversation.tsx";
import { DeviceIcon } from "./device-icon.tsx";
import { RISE } from "./motion.ts";
import { StageTag } from "./stage.tsx";
import type { Project, ProjectComment } from "./types.ts";

type Opened = { comment: ProjectComment; project: Project };
type Props = {
	/** Nulo fecha a folha. */
	opened: Opened | null;
	onReply: (comment: ProjectComment, text: string) => Promise<void>;
	onResolve: (comment: ProjectComment, resolved: boolean) => Promise<void>;
	onClose: () => void;
};

/** A conversa de um comentário. */
export function CommentSheet({ opened, onClose, ...actions }: Props) {
	// Ao fechar, a conversa continua na folha até ela sair da tela.
	const [last, setLast] = useState(opened);
	if (opened && (opened.comment !== last?.comment || opened.project !== last.project)) {
		setLast(opened);
	}
	const shown = opened ?? last;

	return (
		<Sheet open={opened !== null} onOpenChange={(open) => !open && onClose()}>
			{shown && (
				<SheetContent
					// O padrão é o campo de resposta, e no celular o teclado cobriria a conversa.
					onOpenAutoFocus={(event) => {
						event.preventDefault();
						if (event.currentTarget instanceof HTMLElement) event.currentTarget.focus();
					}}
					onCloseAutoFocus={(event) => {
						event.preventDefault();
						const row = document.getElementById(rowId(shown.comment));
						(row ?? document.querySelector("main"))?.focus({ preventScroll: true });
					}}
					className="w-full! gap-0 overflow-hidden outline-none p-0 duration-300 ease-smooth sm:max-w-xl! md:inset-y-2! md:right-2! md:h-auto! md:rounded-2xl md:border"
				>
					<Content key={shown.comment.id} {...shown} {...actions} />
				</SheetContent>
			)}
		</Sheet>
	);
}

function Content({
	comment,
	project,
	onReply,
	onResolve,
}: Opened & Omit<Props, "opened" | "onClose">) {
	const { anchor, device } = comment;
	const point = anchor.text || anchor.label || anchor.heading;
	return (
		<>
			<SheetHeader className="gap-3 border-b p-4 pr-14 md:px-6 md:pt-5">
				<div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
					<span className="tabular-nums">#{comment.number}</span>
					<span>{project.name}</span>
					<StageTag stage={stageOf(comment)} />
				</div>
				<SheetTitle className="text-xl leading-tight tracking-[-0.02em]">
					{comment.pageTitle || comment.page}
				</SheetTitle>
				<SheetDescription asChild>
					<div className="flex flex-wrap items-center gap-x-4 gap-y-1">
						<span className="wrap-anywhere">{comment.page}</span>
						<span className="flex items-center gap-1.5">
							<DeviceIcon device={device} className="size-3.5" />
							{deviceOf(device).label}, {device.width} px
						</span>
					</div>
				</SheetDescription>
			</SheetHeader>
			<motion.div
				initial="out"
				animate="in"
				transition={{ staggerChildren: 0.05, delayChildren: 0.08 }}
				className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain p-4 md:p-6"
			>
				<motion.div
					variants={RISE}
					className="flex items-center gap-4 rounded-xl bg-muted p-3 pl-4"
				>
					<p className="line-clamp-2 min-w-0 flex-1 text-sm text-muted-foreground">
						{point ? `“${point}”` : "O ponto marcado na página"}
					</p>
					<Button variant="outline" size="sm" asChild>
						<a href={reviewLink(project, comment)} target="_blank" rel="noreferrer">
							Abrir no site
							<ArrowUpRightIcon data-icon="inline-end" />
						</a>
					</Button>
				</motion.div>
				<motion.div variants={RISE}>
					<Messages messages={comment.messages} />
				</motion.div>
			</motion.div>
			<Reply comment={comment} onReply={onReply} onResolve={onResolve} />
		</>
	);
}
