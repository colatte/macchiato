import { BellIcon, BellRingIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

import { timeAgo } from "@repo/widget/ui/time.ts";

import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

import { canAlert, type Notification as Item } from "./notifications.ts";
import { Initials, Unread } from "./person.tsx";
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
	const [isOpen, setIsOpen] = useState(false);
	// Abrir um aviso marca ele como lido: sem guardar, a lista mudaria de forma enquanto some.
	const [shown, setShown] = useState(items);
	if (isOpen && shown !== items) setShown(items);
	const unread = items.filter((item) => item.isUnread).length;
	return (
		<DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
			<DropdownMenuTrigger asChild>
				<Button
					variant="ghost"
					size="icon"
					aria-label={unread ? `Notificações: ${unread} não lidas` : "Notificações"}
					className="relative text-muted-foreground"
				>
					<BellIcon />
					{unread > 0 && (
						<span
							aria-hidden="true"
							className="absolute -top-0.5 -right-0.5 touch:top-1 touch:right-1 flex h-4 min-w-4 animate-in items-center justify-center rounded-full bg-amber px-1 text-[10px] leading-none font-semibold text-amber-foreground tabular-nums ring-2 ring-background zoom-in-50"
						>
							{unread > 9 ? "9+" : unread}
						</span>
					)}
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent
				align="end"
				collisionPadding={12}
				className="flex max-h-[min(30rem,var(--radix-dropdown-menu-content-available-height))] w-[min(23rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-xl p-0"
			>
				<div className="flex h-11 shrink-0 items-center justify-between gap-4 border-b pr-1 pl-3">
					<span className="text-sm font-medium">Notificações</span>
					<AnimatePresence initial={false}>
						{shown.some((item) => item.isUnread) && (
							<motion.div exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
								<DropdownMenuItem
									onSelect={(event) => {
										event.preventDefault();
										onReadAll();
									}}
									className="text-xs text-muted-foreground"
								>
									Marcar todas como lidas
								</DropdownMenuItem>
							</motion.div>
						)}
					</AnimatePresence>
				</div>
				{shown.length === 0 ? (
					<p className="p-3 pb-4 text-sm text-muted-foreground">
						Nada por aqui. Você é avisado quando um cliente comenta ou responde.
					</p>
				) : (
					<div className="min-h-0 overflow-y-auto overscroll-contain p-1">
						{shown.slice(0, SHOWN).map((item) => {
							const { comment, message, isReply, isUnread } = item;
							const project = projects.find(({ id }) => id === comment.projectId);
							return (
								<DropdownMenuItem
									key={message.id}
									asChild
									className="items-start gap-3 rounded-lg p-2"
								>
									<Link href={hrefOf(item)}>
										<Initials name={message.author} className="size-7" />
										<span
											className={cn(
												"flex min-w-0 flex-1 flex-col gap-0.5 transition-colors duration-200",
												!isUnread && "text-muted-foreground",
											)}
										>
											<span className="text-[13px] leading-snug">
												<span className="font-medium">
													{message.author}
												</span>{" "}
												{isReply ? "respondeu em" : "comentou em"}{" "}
												{project?.name}
											</span>
											<span className="line-clamp-2 text-sm leading-snug font-medium wrap-anywhere">
												{message.text}
											</span>
											<time
												dateTime={message.createdAt}
												className="text-xs text-muted-foreground"
											>
												{timeAgo(message.createdAt)}
											</time>
										</span>
										{/* O lugar do ponto fica guardado, para o texto não quebrar diferente ao ser lido. */}
										<span className="mt-2 size-2 shrink-0">
											{isUnread && <Unread />}
										</span>
									</Link>
								</DropdownMenuItem>
							);
						})}
					</div>
				)}
				<AlertOption />
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/** O aviso do sistema depende de permissão, e o navegador só a pede depois de um clique. */
function AlertOption() {
	const [permission, setPermission] = useState(() =>
		canAlert() ? Notification.permission : "denied",
	);
	if (permission !== "default") return null;
	return (
		<div className="shrink-0 border-t p-1">
			<DropdownMenuItem
				onSelect={(event) => {
					event.preventDefault();
					void Notification.requestPermission().then(setPermission);
				}}
				className="rounded-lg text-[13px] text-muted-foreground"
			>
				<BellRingIcon /> Avisar também com o painel em outra aba
			</DropdownMenuItem>
		</div>
	);
}
