import { ChevronDown, MessageCirclePlus, MessagesSquare, X } from "lucide-preact";
import type { RefObject } from "preact";
import { useState } from "preact/hooks";

import { pageKey } from "../page.ts";
import type { Spot } from "../tracker.ts";
import type { Comment } from "../types.ts";
import { Card } from "./card.tsx";
import type { Talk } from "./conversation.tsx";
import { Presence } from "./presence.tsx";

export const LIST_WIDTH = 400;

type Props = {
	box: RefObject<HTMLElement>;
	comments: Comment[];
	page: string;
	spots: Map<string, Spot>;
	openId: string | null;
	resolved: boolean;
	onTab: (resolved: boolean) => void;
	talk: Talk;
	onToggle: (comment: Comment) => void;
	onComment: () => void;
	onClose: () => void;
};

export function List({
	box,
	comments,
	page,
	spots,
	openId,
	resolved,
	onTab,
	talk,
	onToggle,
	onComment,
	onClose,
}: Props) {
	const [unfolded, setUnfolded] = useState<boolean | null>(null);
	// A conversa aberta é sempre desta aba: se outra pessoa a resolve, fica aqui até ser fechada.
	const shown = comments.filter(
		(one) => Boolean(one.resolvedAt) === resolved || one.id === openId,
	);
	const isHere = (comment: Comment) => pageKey(comment.page) === page;
	const here = shown.filter(isHere);
	const elsewhere = shown.filter((comment) => !isHere(comment));
	const count = (done: boolean) =>
		comments.filter((one) => Boolean(one.resolvedAt) === done).length;
	// Sem nada nesta página, o que interessa está nas outras.
	const showElsewhere = unfolded ?? here.length === 0;

	const card = (comment: Comment, index: number) => (
		<div key={comment.id} class="collapse">
			<div>
				<Card
					comment={comment}
					index={index}
					open={comment.id === openId}
					status={isHere(comment) ? spots.get(comment.id)?.status : undefined}
					talk={talk}
					onToggle={() => onToggle(comment)}
				/>
			</div>
		</div>
	);
	const pages = [...new Set(elsewhere.map((comment) => pageKey(comment.page)))];

	return (
		<aside
			ref={box}
			class="list"
			aria-label="Comentários"
			tabIndex={-1}
			style={{ "--width": `${LIST_WIDTH}px` }}
		>
			<header class="bar">
				<h2>Comentários</h2>
				<button type="button" class="button" onClick={onComment}>
					<MessageCirclePlus size={16} aria-hidden="true" /> Comentar
				</button>
				<button type="button" class="icon" aria-label="Fechar" onClick={onClose}>
					<X size={18} aria-hidden="true" />
				</button>
			</header>
			<div class="tabs" data-second={resolved}>
				{[false, true].map((done) => (
					<button
						key={String(done)}
						type="button"
						aria-pressed={resolved === done}
						onClick={() => onTab(done)}
					>
						{done ? "Resolvidos" : "Abertos"} <span>{count(done)}</span>
					</button>
				))}
			</div>
			<div class="scroll" key={String(resolved)}>
				{shown.length === 0 && (
					<div class="empty">
						<MessagesSquare size={22} strokeWidth={1.5} aria-hidden="true" />
						<b>{resolved ? "Nada resolvido ainda" : "Nada em aberto"}</b>
						<p>
							{resolved
								? "O que for resolvido fica guardado aqui."
								: "Para marcar um ponto do site, use Comentar."}
						</p>
					</div>
				)}
				<Presence>{here.map(card)}</Presence>
				{elsewhere.length > 0 && (
					<button
						type="button"
						class="fold"
						aria-expanded={showElsewhere}
						onClick={() => setUnfolded(!showElsewhere)}
					>
						Em outras páginas <span>{elsewhere.length}</span>
						<ChevronDown size={15} aria-hidden="true" />
					</button>
				)}
				<Presence>
					{showElsewhere && elsewhere.length > 0 && (
						<div key="elsewhere" class="collapse">
							<div>
								{pages.map((path) => {
									const group = elsewhere.filter(
										(comment) => pageKey(comment.page) === path,
									);
									return (
										<section key={path}>
											<h3>{group[0]?.pageTitle || path}</h3>
											{group.map(card)}
										</section>
									);
								})}
							</div>
						</div>
					)}
				</Presence>
			</div>
		</aside>
	);
}
