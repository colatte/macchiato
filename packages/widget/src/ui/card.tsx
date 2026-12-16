import { Clock, MessageSquare, Monitor, Smartphone, Tablet } from "lucide-preact";
import { useEffect, useRef } from "preact/hooks";

import type { Spot } from "../tracker.ts";
import type { Comment } from "../types.ts";
import { Avatar } from "./avatar.tsx";
import { Conversation, type Talk } from "./conversation.tsx";
import { deviceOf } from "./device.ts";
import { Presence } from "./presence.tsx";
import { timeAgo } from "./time.ts";

const DEVICES = { phone: Smartphone, tablet: Tablet, computer: Monitor };

const STATUS: Partial<Record<Spot["status"], string>> = {
	maybe: "Conteúdo mudou",
	hidden: "Escondido nesta tela",
	lost: "Saiu da página",
};

type Props = {
	comment: Comment;
	index: number;
	open: boolean;
	status?: Spot["status"];
	talk: Talk;
	onToggle: () => void;
};

export function Card({ comment, index, open, status, talk, onToggle }: Props) {
	const card = useRef<HTMLElement>(null);
	const [first, ...replies] = comment.messages;
	const { kind, label } = deviceOf(comment.device);
	const Icon = DEVICES[kind];
	const tag = status && STATUS[status];

	// Aberto pelo pin, o cartão pode estar fora da parte visível da lista. Rola só a lista, não o site.
	useEffect(() => {
		const scroller = card.current?.closest(".scroll");
		if (!open || !card.current || !scroller) return;
		const from =
			card.current.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
		if (from < 0 || from > scroller.clientHeight * 0.4) {
			scroller.scrollBy({ top: from - 12, behavior: "smooth" });
		}
	}, [open]);

	if (!first) return null;
	return (
		<article
			ref={card}
			class="card"
			data-id={comment.id}
			data-open={open}
			data-resolved={Boolean(comment.resolvedAt)}
			style={{ "--i": Math.min(index, 8) }}
		>
			<button type="button" class="summary" aria-expanded={open} onClick={onToggle}>
				<span class="by">
					<Avatar name={first.author} />
					<b>{first.author}</b>
					<span class="number">{comment.number}</span>
				</span>
				<span class="text">{first.text}</span>
				<span class="details">
					<span>
						<Clock size={14} aria-hidden="true" /> {timeAgo(first.createdAt)}
					</span>
					<span>
						<Icon size={14} aria-hidden="true" /> {label}
					</span>
					{replies.length > 0 && (
						<span
							aria-label={`${replies.length} ${replies.length === 1 ? "resposta" : "respostas"}`}
						>
							<MessageSquare size={14} aria-hidden="true" /> {replies.length}
						</span>
					)}
					{tag && <span class="tag">{tag}</span>}
				</span>
			</button>
			<Presence>
				{open && (
					<div key="body" class="collapse">
						<div>
							<Conversation
								comment={comment}
								messages={replies}
								status={status}
								talk={talk}
							/>
						</div>
					</div>
				)}
			</Presence>
		</article>
	);
}
