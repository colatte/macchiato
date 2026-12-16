import { Check, RotateCcw } from "lucide-preact";

import type { Spot } from "../tracker.ts";
import { failureText } from "../refused.ts";
import type { Comment, Message, NewMessage } from "../types.ts";
import { Avatar } from "./avatar.tsx";
import { MessageForm } from "./message-form.tsx";
import { timeAgo } from "./time.ts";

const NOTES: Partial<Record<Spot["status"], string>> = {
	maybe: "O conteúdo daqui mudou. Confira se ainda é este o ponto.",
	hidden: "Este ponto está escondido agora ou neste tamanho de tela.",
	lost: "Este trecho saiu da página. A conversa continua aqui.",
};

export type Failure = { id: string; error: unknown };

/** O que a conversa precisa do app, igual no balão e no cartão da lista. */
export type Talk = {
	name: string;
	onName?: (name: string) => void;
	onReply: (comment: Comment, reply: NewMessage) => Promise<void>;
	onResolve: (comment: Comment, resolved: boolean) => void;
	/** A última mudança que não foi salva. */
	failure: Failure | null;
	drafts: Map<string, string>;
};

type Props = {
	comment: Comment;
	messages: Message[];
	status?: Spot["status"];
	talk: Talk;
	focusOnOpen?: boolean;
};

export function Conversation({ comment, messages, status, talk, focusOnOpen = false }: Props) {
	const { anchor } = comment;
	const was = anchor.text || anchor.label || anchor.ref;
	const note = status && NOTES[status];
	return (
		<>
			{note && (
				<p class="warning">
					{note}
					{status !== "hidden" && was && <q>{was}</q>}
				</p>
			)}
			{messages.length > 0 && (
				<ol class="messages">
					{messages.map((message) => (
						<li key={message.id}>
							<p class="by">
								<Avatar name={message.author} />
								<b>{message.author}</b>
								{message.fromPanel && <span class="team">Equipe</span>}
								<time dateTime={message.createdAt}>
									{timeAgo(message.createdAt)}
								</time>
							</p>
							<p class="text">{message.text}</p>
						</li>
					))}
				</ol>
			)}
			<div class="answer">
				{talk.failure?.id === comment.id && (
					<p class="failure" role="alert">
						{failureText(
							talk.failure.error,
							"A mudança não foi salva. Confira a conexão e tente de novo.",
						)}
					</p>
				)}
				<MessageForm
					label="Escreva uma resposta"
					action="Responder"
					name={talk.name}
					onName={talk.onName}
					onSend={(reply) => talk.onReply(comment, reply)}
					focusOnOpen={focusOnOpen}
					draft={talk.drafts.get(comment.id)}
					onDraft={(text) => talk.drafts.set(comment.id, text)}
				>
					<button
						type="button"
						class="button resolve"
						onClick={() => talk.onResolve(comment, !comment.resolvedAt)}
					>
						{comment.resolvedAt ? (
							<RotateCcw size={15} aria-hidden="true" />
						) : (
							<Check size={16} strokeWidth={2.25} aria-hidden="true" />
						)}
						{comment.resolvedAt ? "Reabrir" : "Resolver"}
					</button>
				</MessageForm>
			</div>
		</>
	);
}
