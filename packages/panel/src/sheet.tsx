import { ArrowUpRight, X } from "lucide-preact";

import { Conversation, type Talk } from "@repo/widget/ui/conversation.tsx";
import { deviceOf } from "@repo/widget/ui/device.ts";

import { reviewLink, stageOf } from "./comments.ts";
import { StageTag } from "./inbox.tsx";
import type { Project, ProjectComment } from "./types.ts";

type Props = { comment: ProjectComment; project: Project; talk: Talk; onClose: () => void };

/** A conversa de um comentário, com a mesma peça que o cliente vê no site. */
export function Sheet({ comment, project, talk, onClose }: Props) {
	const { anchor, device } = comment;
	const { Icon, label } = deviceOf(device);
	const point = anchor.text || anchor.label || anchor.heading;
	return (
		<>
			<header class="sheet-bar">
				<span class="number">{comment.number}</span>
				<h2>{project.name}</h2>
				<StageTag stage={stageOf(comment)} />
				<button type="button" class="icon" aria-label="Fechar" onClick={onClose}>
					<X size={18} aria-hidden="true" />
				</button>
			</header>
			<div class="point">
				<div>
					<b>{comment.pageTitle || comment.page}</b>
					<span class="details">
						<span>{comment.page}</span>
						<span>
							<Icon size={14} aria-hidden="true" /> {label}, {device.width} px
						</span>
					</span>
					{point && <q>{point}</q>}
				</div>
				<a
					class="button"
					href={reviewLink(project, comment)}
					target="_blank"
					rel="noreferrer"
				>
					Abrir no site <ArrowUpRight size={15} aria-hidden="true" />
				</a>
			</div>
			<Conversation comment={comment} messages={comment.messages} talk={talk} />
		</>
	);
}
