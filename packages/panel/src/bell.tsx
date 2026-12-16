import { Bell, BellRing } from "lucide-preact";
import { useState } from "preact/hooks";

import { Avatar } from "@repo/widget/ui/avatar.tsx";
import { timeAgo } from "@repo/widget/ui/time.ts";

import { canAlert, type Notification as Item } from "./notifications.ts";
import { Popup } from "./popup.tsx";
import { Link } from "./route.tsx";
import type { Project } from "./types.ts";

const SHOWN = 30;

type Props = {
	items: Item[];
	projects: Project[];
	hrefOf: (item: Item) => string;
	onReadAll: () => void;
};

export function NotificationBell({ items, projects, hrefOf, onReadAll }: Props) {
	const unread = items.filter((item) => item.isUnread).length;
	return (
		<Popup
			class="notices"
			side="below"
			buttonClass="icon bell"
			label={unread ? `Notificações: ${unread} não lidas` : "Notificações"}
			tip="Notificações"
			button={
				<>
					<Bell size={17} aria-hidden="true" />
					{unread > 0 && (
						<span class="bell-count" aria-hidden="true">
							{unread > 9 ? "9+" : unread}
						</span>
					)}
				</>
			}
		>
			<header>
				<b>Notificações</b>
				{unread > 0 && (
					<button type="button" class="text-button" onClick={onReadAll}>
						Marcar todas como lidas
					</button>
				)}
			</header>
			{items.length === 0 ? (
				<p class="notices-empty">
					Nada por aqui. Você é avisado quando um cliente comenta ou responde.
				</p>
			) : (
				<div class="notices-list">
					{items.slice(0, SHOWN).map((item) => {
						const { comment, message, isReply } = item;
						const project = projects.find(({ id }) => id === comment.projectId);
						return (
							<Link
								key={message.id}
								class="notice"
								data-unread={item.isUnread}
								href={hrefOf(item)}
							>
								<Avatar name={message.author} />
								<span>
									<small>
										<b>{message.author}</b>{" "}
										{isReply ? "respondeu em" : "comentou em"} {project?.name}
									</small>
									<span class="notice-text">{message.text}</span>
									<time dateTime={message.createdAt}>
										{timeAgo(message.createdAt)}
									</time>
								</span>
								{item.isUnread && <Unread />}
							</Link>
						);
					})}
				</div>
			)}
			<AlertOption />
		</Popup>
	);
}

export function Unread() {
	return (
		<span class="unread">
			<span class="sr-only">Não lida</span>
		</span>
	);
}

/** O aviso do sistema depende de permissão, e o navegador só a pede depois de um clique. */
function AlertOption() {
	const [permission, setPermission] = useState(() =>
		canAlert() ? Notification.permission : "denied",
	);
	if (permission !== "default") return null;
	return (
		<button
			type="button"
			class="notices-option"
			onClick={() => void Notification.requestPermission().then(setPermission)}
		>
			<BellRing size={15} aria-hidden="true" /> Avisar também com o painel em outra aba
		</button>
	);
}
