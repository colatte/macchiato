import { CheckIcon, RotateCcwIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState, type SubmitEvent } from "react";

import { LIMITS } from "@repo/widget/limits";
import type { Message } from "@repo/widget/types";
import { timeAgo } from "@repo/widget/ui/time.ts";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";

import { RISE } from "./motion.ts";
import { Initials } from "./person.tsx";
import type { ProjectComment } from "./types.ts";

const NOT_SENT = "A resposta não foi enviada. Confira a conexão e tente de novo.";
const NOT_SAVED = "A mudança não foi salva. Confira a conexão e tente de novo.";

/** Fora da tela: quem volta do login depois de a sessão vencer reencontra o que escrevia. */
const drafts = new Map<string, string>();

type Props = {
	comment: ProjectComment;
	onReply: (comment: ProjectComment, text: string) => Promise<void>;
	onResolve: (comment: ProjectComment, resolved: boolean) => Promise<void>;
};

export function Messages({ messages }: { messages: Message[] }) {
	return (
		<ol className="flex flex-col gap-6">
			<AnimatePresence initial={false}>
				{messages.map((message) => (
					<motion.li
						key={message.id}
						variants={RISE}
						initial="out"
						animate="in"
						className="flex gap-3"
					>
						<Initials name={message.author} />
						<div className="flex min-w-0 flex-1 flex-col gap-1 pt-1">
							<p className="flex items-center gap-2 text-sm">
								<span className="truncate font-medium">{message.author}</span>
								{message.fromPanel && <Badge variant="secondary">Equipe</Badge>}
								<time
									dateTime={message.createdAt}
									className="ml-auto shrink-0 text-xs text-muted-foreground"
								>
									{timeAgo(message.createdAt)}
								</time>
							</p>
							<p className="text-[15px] leading-relaxed wrap-anywhere whitespace-pre-wrap">
								{message.text}
							</p>
						</div>
					</motion.li>
				))}
			</AnimatePresence>
		</ol>
	);
}

export function Reply({ comment, onReply, onResolve }: Props) {
	const [text, setText] = useState(() => drafts.get(comment.id) ?? "");
	const [sending, setSending] = useState(false);
	const [failure, setFailure] = useState("");

	function write(next: string) {
		setText(next);
		drafts.set(comment.id, next);
	}

	async function send(event: SubmitEvent<HTMLFormElement>) {
		event.preventDefault();
		if (sending || !text.trim()) return;
		setSending(true);
		setFailure("");
		try {
			await onReply(comment, text.trim());
			write("");
		} catch {
			setFailure(NOT_SENT);
		} finally {
			setSending(false);
		}
	}

	function resolve() {
		setFailure("");
		onResolve(comment, !comment.resolvedAt).catch(() => setFailure(NOT_SAVED));
	}

	return (
		<form
			onSubmit={send}
			className="flex flex-col gap-3 border-t bg-popover p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:px-6"
		>
			<Textarea
				required
				maxLength={LIMITS.message}
				aria-label="Escreva uma resposta"
				placeholder="Escreva uma resposta"
				value={text}
				onChange={(event) => write(event.target.value)}
				onKeyDown={(event) => {
					if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
						event.currentTarget.form?.requestSubmit();
					}
				}}
				className="max-h-48 min-h-20 resize-none rounded-xl px-3 py-2.5"
			/>
			{failure && (
				<p role="alert" className="text-sm text-destructive">
					{failure}
				</p>
			)}
			<div className="flex justify-end gap-2">
				<Button type="button" variant="outline" onClick={resolve}>
					{comment.resolvedAt ? (
						<RotateCcwIcon data-icon="inline-start" />
					) : (
						<CheckIcon data-icon="inline-start" />
					)}
					{comment.resolvedAt ? "Reabrir" : "Resolver"}
				</Button>
				<Button type="submit" aria-disabled={sending} title="⌘ ou Ctrl + Enter">
					{sending && <Spinner />}
					Responder
				</Button>
			</div>
		</form>
	);
}
