import type { Message } from "@repo/widget/types";

import type { Overview, ProjectComment } from "./types.ts";

export type Notification = {
	comment: ProjectComment;
	message: Message;
	isReply: boolean;
	isUnread: boolean;
};

/** Cada mensagem que veio do site, da mais nova para a mais antiga. */
export function notificationsOf(overview: Overview): Notification[] {
	return overview.comments
		.flatMap((comment) => {
			const mine = comment.messages.findLast((message) => message.fromPanel);
			// Quem respondeu leu o que veio antes.
			const read = [overview.seen.all, overview.seen.comments[comment.id], mine?.createdAt];
			return comment.messages
				.map((message, index) => ({
					comment,
					message,
					isReply: index > 0,
					isUnread: read.every((moment) => !moment || message.createdAt > moment),
				}))
				.filter(({ message }) => !message.fromPanel);
		})
		.toSorted((a, b) => b.message.createdAt.localeCompare(a.message.createdAt));
}

export const canAlert = () => "Notification" in window && isSecureContext;

/** Aviso do sistema, para quando o painel está em outra aba. */
export function alertOutside(title: string, body: string, onClick: () => void) {
	if (!canAlert() || Notification.permission !== "granted") return;
	const alert = new Notification(title, { body, icon: "/icon.svg", tag: "macchiato" });
	alert.addEventListener("click", () => {
		window.focus();
		onClick();
		alert.close();
	});
}
