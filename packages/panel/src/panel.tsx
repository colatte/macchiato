import { ArrowUpRight, ChevronRight, PanelLeft, Pencil, Plus } from "lucide-preact";
import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";

import { inOrder } from "@repo/widget/in-order";
import { recall, remember } from "@repo/widget/memory";
import type { Comment } from "@repo/widget/types";
import type { Failure, Talk } from "@repo/widget/ui/conversation.tsx";
import { Presence } from "@repo/widget/ui/presence.tsx";

import { api, type Details } from "./api.ts";
import { NotificationBell } from "./bell.tsx";
import { hostOf, reviewLink } from "./comments.ts";
import { CopyButton } from "./copy-button.tsx";
import { Inbox } from "./inbox.tsx";
import { Modal } from "./modal.tsx";
import { alertOutside, notificationsOf, type Notification } from "./notifications.ts";
import { ProjectForm } from "./project-form.tsx";
import { Install, Projects } from "./projects.tsx";
import { Link, navigate, useRoute, withParams } from "./route.tsx";
import { Sheet } from "./sheet.tsx";
import { Sidebar } from "./sidebar.tsx";
import { Skeleton } from "./skeleton.tsx";
import { Tips } from "./tips.tsx";
import { toast, Toasts } from "./toasts.tsx";
import type { Overview } from "./types.ts";

const NARROW = "(max-width: 820px)";
const MENU_KEY = /Mac|iPhone|iPad/.test(navigator.userAgent) ? "⌘B" : "Ctrl B";

/** Fora da tela: quem volta do login depois de a sessão vencer reencontra o que escrevia. */
const drafts = new Map<string, string>();

type Props = { me: string; onLeave: () => void };

export function Panel({ me, onLeave }: Props) {
	const url = useRoute();
	const [overview, setOverview] = useState<Overview | null>(null);
	const [dialog, setDialog] = useState<"menu" | "add" | "edit" | null>(null);
	const [collapsed, setCollapsed] = useState(
		() => recall("localStorage", "menu") === "collapsed",
	);
	const [failure, setFailure] = useState<Failure | null>(null);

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

	const main = useRef<HTMLElement>(null);
	useEffect(() => {
		// No computador quem rola é o cartão; no celular, a página.
		main.current?.scrollTo(0, 0);
		window.scrollTo(0, 0);
	}, [url.pathname]);

	const toggleMenu = useCallback(() => {
		if (matchMedia(NARROW).matches) {
			setDialog((now) => (now === "menu" ? null : "menu"));
			return;
		}
		setCollapsed((now) => {
			remember("localStorage", "menu", now ? "" : "collapsed");
			return !now;
		});
	}, []);
	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (event.key.toLowerCase() !== "b" || !(event.metaKey || event.ctrlKey)) return;
			event.preventDefault();
			toggleMenu();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [toggleMenu]);

	if (!overview) return <Skeleton />;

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

	const talk: Talk = {
		name: me,
		onReply: async ({ id }, { text }) => {
			if (comment) replace(await api.reply(comment.projectId, id, text));
		},
		onResolve: ({ id }, resolved) => {
			if (!comment) return;
			const { projectId, number } = comment;
			const change = (to: boolean) => api.resolve(projectId, id, to).then(replace);
			setFailure(null);
			change(resolved).then(
				() => {
					if (!resolved) return;
					if (new URL(location.href).searchParams.get("c") === id) closeComment();
					toast({
						text: `Comentário ${number} resolvido`,
						action: "Desfazer",
						onAction: () =>
							void change(false).catch(() =>
								toast({ text: "Não foi possível desfazer. Confira a conexão." }),
							),
					});
				},
				(error: unknown) => setFailure({ id, error }),
			);
		},
		failure,
		drafts,
	};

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
		toast({
			text: "Link novo criado",
			detail: "O antigo parou de funcionar. Mande o novo ao cliente.",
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
			() => toast({ text: "Não foi possível marcar como lidas. Confira a conexão." }),
		);
	}

	const sidebar = (onChoose?: () => void) => (
		<Sidebar
			me={me}
			collapsed={collapsed && !onChoose}
			overview={overview}
			path={url.pathname}
			onAdd={() => setDialog("add")}
			onLogout={logout}
			onChoose={onChoose}
		/>
	);

	return (
		<div class="shell" data-collapsed={collapsed}>
			<aside class="side-fixed">
				{sidebar()}
				<button
					type="button"
					class="rail-edge"
					tabIndex={-1}
					aria-hidden="true"
					title={collapsed ? "Abrir menu" : "Recolher menu"}
					onClick={toggleMenu}
				/>
			</aside>
			<main ref={main}>
				<header class="top">
					<button
						type="button"
						class="icon"
						aria-label="Abrir ou recolher o menu"
						data-tip={`${collapsed ? "Abrir" : "Recolher"} menu  ${MENU_KEY}`}
						onClick={toggleMenu}
					>
						<PanelLeft size={17} aria-hidden="true" />
					</button>
					<nav class="crumbs" aria-label="Você está em">
						{project && (
							<>
								<Link href="/projetos">Projetos</Link>
								<ChevronRight size={14} aria-hidden="true" />
							</>
						)}
						<b>{title}</b>
					</nav>
					<NotificationBell
						items={notices}
						projects={projects}
						hrefOf={({ comment: { id } }) => withParams(url, { c: id })}
						onReadAll={readAll}
					/>
				</header>
				<div class="page" key={url.pathname}>
					<header class="heading">
						<div class="title">
							<h1>{title}</h1>
							{!isMissing && (
								<p>
									{project ? (
										<a
											href={reviewLink(project)}
											target="_blank"
											rel="noreferrer"
										>
											{hostOf(project)}{" "}
											<ArrowUpRight size={14} aria-hidden="true" />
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
							<div class="actions">
								<button
									type="button"
									class="button"
									onClick={() => setDialog("edit")}
								>
									<Pencil size={15} aria-hidden="true" /> Editar
								</button>
								<CopyButton
									text={reviewLink(project)}
									label="Copiar link de revisão"
									class="button primary"
								/>
							</div>
						)}
						{isProjects && projects.length > 0 && (
							<div class="actions">
								<button
									type="button"
									class="button primary"
									onClick={() => setDialog("add")}
								>
									<Plus size={16} aria-hidden="true" /> Novo projeto
								</button>
							</div>
						)}
					</header>
					<Presence>
						{project && !project.connectedAt && (
							<div key="install" class="collapse">
								<div>
									<Install />
								</div>
							</div>
						)}
					</Presence>
					{isMissing ? (
						<div class="blank">
							<b>Nada neste endereço</b>
							<p>Confira o link ou escolha um site no menu.</p>
							<Link class="button" href="/projetos">
								Ver projetos
							</Link>
						</div>
					) : isProjects || projects.length === 0 ? (
						<Projects overview={overview} onAdd={() => setDialog("add")} />
					) : (
						<Inbox
							overview={overview}
							project={project}
							unread={new Set(unread.map((notice) => notice.comment.id))}
						/>
					)}
				</div>
			</main>

			<Presence>
				{comment && commentProject && (
					<Modal
						key={comment.id}
						class="sheet"
						label={`Comentário ${comment.number}`}
						onClose={closeComment}
					>
						<Sheet
							comment={comment}
							project={commentProject}
							talk={talk}
							onClose={closeComment}
						/>
					</Modal>
				)}
			</Presence>
			<Presence>
				{dialog === "menu" && (
					<Modal key="menu" class="drawer" label="Menu" onClose={closeDialog}>
						{sidebar(closeDialog)}
					</Modal>
				)}
			</Presence>
			<Presence>
				{(dialog === "add" || (dialog === "edit" && project)) && (
					<Modal
						key={dialog}
						class="box"
						label={dialog === "add" ? "Novo projeto" : "Editar projeto"}
						onClose={closeDialog}
					>
						<ProjectForm
							project={dialog === "edit" ? project : undefined}
							onSave={dialog === "edit" ? edit : add}
							onRenew={renew}
							onClose={closeDialog}
						/>
					</Modal>
				)}
			</Presence>
			<Toasts />
			<Tips />
		</div>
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
			toast({
				text,
				detail: message.text,
				...(openId ? {} : { action: "Abrir", onAction: open }),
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
