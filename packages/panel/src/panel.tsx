import { ArrowUpRightIcon, PencilIcon, PlusIcon } from "lucide-react";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { inOrder } from "@repo/widget/in-order";
import { recall, remember } from "@repo/widget/memory";
import type { Comment } from "@repo/widget/types";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@/components/ui/empty";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

import { api, type Details } from "./api.ts";
import { AppSidebar } from "./app-sidebar.tsx";
import { NotificationBell } from "./bell.tsx";
import { CommentSheet } from "./comment-sheet.tsx";
import { hostOf, reviewLink } from "./comments.ts";
import { CopyButton } from "./copy-button.tsx";
import { Inbox } from "./inbox.tsx";
import { SMOOTH } from "./motion.ts";
import { alertOutside, notificationsOf, type Notification } from "./notifications.ts";
import { ProjectForm } from "./project-form.tsx";
import { Install, Projects } from "./projects.tsx";
import { Link, navigate, useRoute, withParams } from "./route.tsx";
import type { Overview, ProjectComment } from "./types.ts";

type Props = { me: string; onLeave: () => void };

export function Panel({ me, onLeave }: Props) {
	const url = useRoute();
	const [overview, setOverview] = useState<Overview | null>(null);
	const [dialog, setDialog] = useState<"add" | "edit" | null>(null);
	const [isMenuOpen, setIsMenuOpen] = useState(
		() => recall("localStorage", "menu") !== "collapsed",
	);

	const [load] = useState(() => inOrder(() => api.overview(), setOverview));
	const refresh = useCallback(() => {
		load().catch(() => {
			/* sem conexão: o EventSource reconecta e chama de novo */
		});
	}, [load]);
	useEffect(() => {
		refresh();
		return api.watch(refresh);
	}, [refresh]);

	const notices = useMemo(() => (overview ? notificationsOf(overview) : []), [overview]);
	const unread = notices.filter((notice) => notice.isUnread);
	useEffect(() => {
		document.title = unread.length ? `(${unread.length}) Macchiato` : "Macchiato";
	}, [unread.length]);

	const openId = url.searchParams.get("c");
	useArrivals(overview, notices, openId);
	useReading(overview, openId, setOverview);

	useEffect(() => window.scrollTo(0, 0), [url.pathname]);

	if (!overview) return <Loading />;

	const { projects, comments } = overview;
	const projectId = /^\/projetos\/([\w-]+)$/.exec(url.pathname)?.[1];
	const project = projects.find(({ id }) => id === projectId);
	const isProjects = url.pathname === "/projetos";
	const isMissing = !project && !isProjects && url.pathname !== "/";
	const title = isMissing
		? "Página não encontrada"
		: (project?.name ?? (isProjects ? "Projetos" : "Caixa de entrada"));
	const comment = comments.find(({ id }) => id === openId);
	const commentProject = projects.find(({ id }) => id === comment?.projectId);

	const closeComment = () => navigate(withParams(new URL(location.href), { c: null }));
	const closeDialog = () => setDialog(null);

	const replace = (changed: Comment) =>
		setOverview(
			(now) =>
				now && {
					...now,
					comments: now.comments.map((one) =>
						one.id === changed.id ? { ...one, ...changed } : one,
					),
				},
		);

	async function reply({ projectId: site, id }: ProjectComment, text: string) {
		replace(await api.reply(site, id, text));
	}

	async function resolve({ projectId: site, id, number }: ProjectComment, resolved: boolean) {
		replace(await api.resolve(site, id, resolved));
		if (!resolved) return;
		if (new URL(location.href).searchParams.get("c") === id) closeComment();
		const undo = () =>
			api.resolve(site, id, false).then(replace, () => {
				toast("Não foi possível desfazer. Confira a conexão.");
			});
		toast(`Comentário ${number} resolvido`, {
			action: { label: "Desfazer", onClick: () => void undo() },
		});
	}

	async function add(details: Details) {
		const created = await api.addProject(details);
		setOverview((now) => {
			if (!now) return now;
			// O aviso do servidor pode ter chegado antes e já trazido o projeto.
			const others = now.projects.filter(({ id }) => id !== created.id);
			return { ...now, projects: [...others, created] };
		});
		closeDialog();
		navigate(`/projetos/${created.id}`);
	}

	async function edit(details: Details) {
		if (!project) return;
		await api.editProject(project.id, details);
		refresh();
		closeDialog();
	}

	async function renew() {
		if (!project) return;
		const renewed = await api.renewLink(project.id);
		setOverview(
			(now) =>
				now && {
					...now,
					projects: now.projects.map((one) => (one.id === renewed.id ? renewed : one)),
				},
		);
		closeDialog();
		toast("Link novo criado", {
			description: "O antigo parou de funcionar. Mande o novo ao cliente.",
		});
	}

	function logout() {
		api.logout().then(onLeave, () => {
			/* sem conexão: continua dentro, e o botão segue ali */
		});
	}

	function readAll() {
		const [latest] = notices;
		if (!latest) return;
		api.markSeen(latest.message.createdAt).then(
			(seen) => setOverview((now) => now && { ...now, seen }),
			() => toast("Não foi possível marcar como lidas. Confira a conexão."),
		);
	}

	return (
		<Frame
			isMenuOpen={isMenuOpen}
			onMenu={(open) => {
				setIsMenuOpen(open);
				remember("localStorage", "menu", open ? "" : "collapsed");
			}}
		>
			<AppSidebar
				me={me}
				overview={overview}
				path={url.pathname}
				onAdd={() => setDialog("add")}
				onLogout={logout}
			/>
			<SidebarInset className="min-w-0">
				<header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-3 md:static md:bg-transparent md:px-5">
					<SidebarTrigger className="-ml-1 text-muted-foreground" />
					<Separator
						orientation="vertical"
						className="mr-1 data-vertical:h-4 data-vertical:self-center"
					/>
					<nav
						aria-label="Você está em"
						className="flex min-w-0 items-center gap-1.5 text-sm"
					>
						{project && (
							<>
								<Link
									href="/projetos"
									className="text-muted-foreground transition-colors hover:text-foreground"
								>
									Projetos
								</Link>
								<span aria-hidden="true" className="text-muted-foreground/50">
									/
								</span>
							</>
						)}
						<span className="truncate font-medium">{title}</span>
					</nav>
					<div className="ml-auto">
						<NotificationBell
							items={notices}
							projects={projects}
							hrefOf={({ comment: { id } }) => withParams(url, { c: id })}
							onReadAll={readAll}
						/>
					</div>
				</header>

				<motion.div
					key={url.pathname}
					initial={{ opacity: 0, y: 6 }}
					animate={{ opacity: 1, y: 0 }}
					transition={{ duration: 0.35, ease: SMOOTH }}
					className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-5 py-7 md:px-8 md:py-9"
				>
					<div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
						<div className="flex min-w-0 flex-col gap-2">
							<h1 className="text-[32px] leading-[1.05] tracking-[-0.03em] wrap-anywhere">
								{title}
							</h1>
							{!isMissing && (
								<p className="text-[15px] text-muted-foreground">
									{project ? (
										<a
											href={reviewLink(project)}
											target="_blank"
											rel="noreferrer"
											className="inline-flex items-center gap-1 transition-colors hover:text-foreground"
										>
											{hostOf(project)}
											<ArrowUpRightIcon
												aria-hidden="true"
												className="size-3.5"
											/>
										</a>
									) : isProjects ? (
										"Cada site em revisão e o link para mandar ao cliente."
									) : (
										"O que os clientes marcaram em todos os sites, do mais recente ao mais antigo."
									)}
								</p>
							)}
						</div>
						{project && (
							<div className="flex gap-2">
								<Button variant="outline" onClick={() => setDialog("edit")}>
									<PencilIcon data-icon="inline-start" />
									Editar
								</Button>
								<CopyButton
									text={reviewLink(project)}
									label="Copiar link de revisão"
									variant="default"
								/>
							</div>
						)}
						{isProjects && projects.length > 0 && (
							<Button onClick={() => setDialog("add")}>
								<PlusIcon data-icon="inline-start" />
								Novo projeto
							</Button>
						)}
					</div>

					<AnimatePresence initial={false}>
						{project && !project.connectedAt && (
							<motion.div
								exit={{ opacity: 0, height: 0, marginBottom: -32 }}
								transition={{ duration: 0.4, ease: SMOOTH }}
								className="overflow-hidden"
							>
								<Install />
							</motion.div>
						)}
					</AnimatePresence>

					{isMissing ? (
						<Empty className="rounded-2xl border border-dashed py-16">
							<EmptyHeader>
								<EmptyTitle>Nada neste endereço</EmptyTitle>
								<EmptyDescription>
									Confira o link ou escolha um site no menu.
								</EmptyDescription>
							</EmptyHeader>
							<EmptyContent>
								<Button variant="outline" asChild>
									<Link href="/projetos">Ver projetos</Link>
								</Button>
							</EmptyContent>
						</Empty>
					) : isProjects || projects.length === 0 ? (
						<Projects overview={overview} onAdd={() => setDialog("add")} />
					) : (
						<Inbox
							overview={overview}
							project={project}
							unread={new Set(unread.map((notice) => notice.comment.id))}
						/>
					)}
				</motion.div>
			</SidebarInset>

			<CommentSheet
				opened={comment && commentProject ? { comment, project: commentProject } : null}
				onReply={reply}
				onResolve={resolve}
				onClose={closeComment}
			/>
			<Dialog open={dialog === "add"} onOpenChange={(open) => !open && closeDialog()}>
				<DialogContent className="sm:max-w-md">
					<ProjectForm onSave={add} />
				</DialogContent>
			</Dialog>
			{project && (
				<Dialog open={dialog === "edit"} onOpenChange={(open) => !open && closeDialog()}>
					<DialogContent className="sm:max-w-md">
						<ProjectForm project={project} onSave={edit} onRenew={renew} />
					</DialogContent>
				</Dialog>
			)}
		</Frame>
	);
}

type FrameProps = {
	isMenuOpen: boolean;
	onMenu: (open: boolean) => void;
	children: ReactNode;
};

function Frame({ isMenuOpen, onMenu, children }: FrameProps) {
	return (
		<MotionConfig reducedMotion="user">
			<TooltipProvider>
				<SidebarProvider open={isMenuOpen} onOpenChange={onMenu}>
					{children}
				</SidebarProvider>
				<Toaster duration={6000} containerAriaLabel="Avisos" />
			</TooltipProvider>
		</MotionConfig>
	);
}

/** O desenho da tela enquanto os dados chegam. Só aparece se demorar. */
function Loading() {
	return (
		<output
			aria-label="Carregando"
			className="mx-auto flex max-w-5xl animate-in flex-col gap-4 px-6 py-24 delay-300 duration-300 fill-mode-backwards fade-in"
		>
			<Skeleton className="h-9 w-64" />
			<Skeleton className="mt-4 mb-6 h-2.5" />
			{[0, 1, 2, 3, 4].map((index) => (
				<Skeleton key={index} className="h-13" />
			))}
		</output>
	);
}

/** Mensagem que chega com o painel aberto: aviso no canto ou, em outra aba, do sistema. */
function useArrivals(overview: Overview | null, notices: Notification[], openId: string | null) {
	const latest = useRef<string | null>(null);
	useEffect(() => {
		if (!overview) return;
		const before = latest.current;
		latest.current = notices[0]?.message.createdAt ?? "";
		// Na primeira carga o sininho já conta o que chegou antes.
		if (before === null) return;
		const arrived = notices.filter(({ message }) => message.createdAt > before);
		const [last] = arrived;
		if (!last) return;

		const { comment, message, isReply } = last;
		const site = overview.projects.find(({ id }) => id === comment.projectId)?.name ?? "";
		const text =
			arrived.length > 1
				? `${arrived.length} mensagens novas`
				: `${message.author} ${isReply ? "respondeu" : "comentou"} em ${site}`;
		const open = () => navigate(withParams(new URL(location.href), { c: comment.id }));
		if (document.visibilityState === "hidden") alertOutside(text, message.text, open);
		else if (comment.id !== openId || arrived.length > 1) {
			// Com uma conversa aberta o resto da tela não recebe clique: o sininho guarda o aviso.
			toast(text, {
				description: message.text,
				...(openId ? {} : { action: { label: "Abrir", onClick: open } }),
			});
		}
	}, [overview, notices, openId]);
}

/** Conversa aberta e à vista conta como lida, inclusive o que chega enquanto ela está aberta. */
function useReading(
	overview: Overview | null,
	openId: string | null,
	setOverview: (change: (now: Overview | null) => Overview | null) => void,
) {
	const last = overview?.comments.find(({ id }) => id === openId)?.messages.at(-1)?.createdAt;
	useEffect(() => {
		if (!openId || !last) return;
		const mark = () => {
			if (document.visibilityState === "hidden") return;
			document.removeEventListener("visibilitychange", mark);
			api.markSeen(last, openId).then(
				(seen) => setOverview((now) => now && { ...now, seen }),
				() => {
					/* sem conexão: continua não lida, e abrir de novo marca */
				},
			);
		};
		document.addEventListener("visibilitychange", mark);
		mark();
		return () => document.removeEventListener("visibilitychange", mark);
	}, [openId, last, setOverview]);
}
