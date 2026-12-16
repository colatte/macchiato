import { Check, List as ListIcon, MessageCirclePlus, X } from "lucide-preact";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";

import type { Api } from "../api.ts";
import { LIMITS } from "../limits.ts";
import { inOrder } from "../in-order.ts";
import { recall, remember } from "../memory.ts";
import { addressOf, pageKey, staysOnSite } from "../page.ts";
import { anchorAt, elementAt, pointOf, type Point } from "../place.ts";
import { startPlacing } from "../placing.ts";
import { createTracker, type Spot, type Tracker } from "../tracker.ts";
import type { Anchor, Comment, NewMessage } from "../types.ts";
import { Conversation, type Failure, type Talk } from "./conversation.tsx";
import { useKeyboardInset, useMedia, usePage } from "./hooks.ts";
import { List, LIST_WIDTH } from "./list.tsx";
import { MessageForm } from "./message-form.tsx";
import { Panel } from "./panel.tsx";
import { Presence } from "./presence.tsx";
import { Rail } from "./rail.tsx";

const DRAFT = "draft";
const NUDGE = 8;
// A lista, mais a folga de um pin.
const LIST = LIST_WIDTH + 44;
const ARROWS: Record<string, Point> = {
	ArrowLeft: { x: -NUDGE, y: 0 },
	ArrowRight: { x: NUDGE, y: 0 },
	ArrowUp: { x: 0, y: -NUDGE },
	ArrowDown: { x: 0, y: NUDGE },
};

type View =
	| { name: "idle" }
	| { name: "placing" }
	| { name: "draft"; element: Element; anchor: Anchor }
	| { name: "list"; id: string | null }
	| { name: "thread"; id: string; fromList: boolean };

type Props = { api: Api; host: HTMLElement; initial: Comment[] };

export function App({ api, host, initial }: Props) {
	const [comments, setComments] = useState(initial);
	const [spots, setSpots] = useState<Map<string, Spot>>(new Map());
	const [view, setView] = useState<View>({ name: "idle" });
	const [resolvedTab, setResolvedTab] = useState(false);
	const [drag, setDrag] = useState<Point | null>(null);
	const [name, setName] = useState(() => recall("localStorage", "name"));
	const [welcomed, setWelcomed] = useState(() => recall("localStorage", "welcomed") === "yes");
	const [failure, setFailure] = useState<Failure | null>(null);

	const page = usePage();
	const compact = useMedia("(max-width: 640px)");
	const touch = useMedia("(pointer: coarse)");
	useKeyboardInset(host);

	const layer = useRef<HTMLDivElement>(null);
	const box = useRef<HTMLDivElement>(null);
	const tip = useRef<HTMLOutputElement>(null);
	const returnFocus = useRef(false);
	const closedId = useRef<string | null>(null);
	const list = useRef<HTMLElement>(null);
	const launcher = useRef<HTMLButtonElement>(null);
	const tracker = useRef<Tracker | null>(null);

	const drafts = useRef(new Map<string, string>());

	const openId = view.name === "thread" || view.name === "list" ? view.id : null;
	const shown = useRef(openId);
	shown.current = openId;
	const openComment = comments.find((comment) => comment.id === openId) ?? null;
	const draft = view.name === "draft" ? view : null;
	const draftAnchor = draft?.anchor;
	const listOpen = view.name === "list";

	// Pedida por outra página ou pelo painel; mesmo resolvida, precisa de pin para abrir.
	const waiting = recall("sessionStorage", "open");
	const pins = useMemo(
		() =>
			comments.filter(
				(comment) =>
					pageKey(comment.page) === page &&
					(!comment.resolvedAt || comment.id === openId || comment.id === waiting),
			),
		[comments, page, openId, waiting],
	);

	useLayoutEffect(() => {
		if (layer.current) tracker.current = createTracker(host, layer.current, setSpots);
	}, [host]);

	useLayoutEffect(() => {
		const draftPin = draftAnchor ? [{ id: DRAFT, anchor: draftAnchor }] : [];
		tracker.current?.pin([...pins, ...draftPin]);
	}, [pins, draftAnchor]);

	// Site que troca de página sem recarregar: o ponto aberto ficou na página anterior.
	useEffect(() => setView({ name: "idle" }), [page]);

	useEffect(() => {
		const refresh = inOrder(() => api.list(), setComments);
		return api.watch(() => {
			refresh().catch(() => {
				/* sem conexão: o EventSource reconecta e chama de novo */
			});
		});
	}, [api]);

	const highlight = useCallback(
		(point: Point | null) => {
			const hint = tip.current;
			if (hint && point) {
				hint.style.opacity = "1";
				hint.style.transform = `translate(${point.x}px, ${point.y}px)`;
			} else if (hint) {
				hint.style.opacity = "0";
			}
			const frame = box.current;
			if (!frame) return;
			const element = point && elementAt(point, host);
			frame.hidden = !element;
			if (!element) return;
			const { left, top, width, height } = element.getBoundingClientRect();
			Object.assign(frame.style, {
				transform: `translate(${left}px, ${top}px)`,
				width: `${width}px`,
				height: `${height}px`,
			});
		},
		[host],
	);

	const place = useCallback(
		(point: Point) => {
			const element = elementAt(point, host);
			if (element) setView({ name: "draft", element, anchor: anchorAt(element, point) });
		},
		[host],
	);

	const welcome = useCallback(() => {
		setWelcomed(true);
		remember("localStorage", "welcomed", "yes");
	}, []);

	// Um passo de cada vez: o cartão aberto, depois a lista.
	const close = useCallback(() => {
		closedId.current = shown.current;
		setView((now) =>
			(now.name === "thread" && now.fromList) || (now.name === "list" && now.id)
				? { name: "list", id: null }
				: { name: "idle" },
		);
	}, []);

	// Quem fechou pelo teclado volta para o botão; quem usou o mouse não vê um foco aparecer à toa.
	const closeByKey = useCallback(() => {
		returnFocus.current = true;
		close();
	}, [close]);

	useEffect(() => {
		if (view.name === "idle" && returnFocus.current) {
			launcher.current?.focus({ preventScroll: true });
		} else if (view.name === "list" && !openId) {
			const card = list.current?.querySelector<HTMLElement>(
				`[data-id="${closedId.current}"] .summary`,
			);
			// O cartão que acabou de ser resolvido está de saída e não recebe foco.
			const root = list.current?.getRootNode() as ShadowRoot | undefined;
			const focused = root?.activeElement;
			const isInside =
				list.current?.contains(focused ?? null) && !focused?.closest("[inert]");
			if (card && !card.closest("[inert]")) card.focus();
			else if (!isInside) list.current?.focus({ preventScroll: true });
		}
		returnFocus.current = false;
		closedId.current = null;
	}, [view.name, openId]);

	useEffect(() => {
		// A marcação trata o Esc por conta própria, antes do site.
		if (view.name === "idle" || view.name === "placing") return;
		const onKey = (event: KeyboardEvent) => {
			// Esc com texto escrito não pode jogar o texto fora, esteja o foco onde estiver.
			const root = layer.current?.getRootNode() as ParentNode | undefined;
			const fields = [
				...(root?.querySelectorAll<HTMLTextAreaElement>(".form textarea") ?? []),
			];
			const written = fields.some((one) => one.value.trim() && !one.closest("[inert]"));
			if (event.key === "Escape" && !written) closeByKey();
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, [view.name, closeByKey]);

	// Antes da pintura: o toque seguinte já precisa encontrar a página em modo de marcar.
	useLayoutEffect(() => {
		if (view.name !== "placing") return;
		return startPlacing({ host, onHover: highlight, onPlace: place, onCancel: closeByKey });
	}, [view.name, host, highlight, place, closeByKey]);

	const locate = useCallback((id: string, anchor: Anchor): Point | null => {
		const element = tracker.current?.elementOf(id);
		return element ? pointOf(element, anchor) : null;
	}, []);

	const locateDraft = (open: { element: Element; anchor: Anchor }) =>
		locate(DRAFT, open.anchor) ?? pointOf(open.element, open.anchor);

	/** Comentário novo já escrito não se perde num toque em outro pin: o painel chama de volta. */
	function keepDraft() {
		const root = layer.current?.getRootNode() as ParentNode | undefined;
		const field = root?.querySelector<HTMLTextAreaElement>(".compose textarea");
		if (!draft || !field?.value.trim()) return false;
		field.focus({ preventScroll: true });
		if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
			field
				.closest(".panel")
				?.animate?.({ translate: ["0", "-5px", "4px", "-2px", "0"] }, { duration: 280 });
		}
		return true;
	}

	function openThread(comment: Comment) {
		if (keepDraft()) return;
		setFailure(null);
		// Endereço que leva para fora não é seguido: a conversa abre aqui mesmo, sem pin.
		if (pageKey(comment.page) !== page && staysOnSite(comment.page)) {
			remember("sessionStorage", "open", comment.id);
			location.assign(comment.page);
			return;
		}
		const element = tracker.current?.elementOf(comment.id);
		const point = element && pointOf(element, comment.anchor);
		if (element && point) {
			const isInSight =
				point.y > 60 && point.y < innerHeight - 60 && point.x > 0 && point.x < innerWidth;
			if (!isInSight) {
				element.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
				// Elemento mais alto que a janela: o meio dele na tela não garante o pin à vista.
				const { y } = pointOf(element, comment.anchor);
				if (y < 60 || y > innerHeight - 60) {
					window.scrollBy({ top: y - innerHeight / 2, behavior: "instant" });
				}
			}
		}
		// Na lista a conversa abre no próprio cartão, desde que o ponto fique à vista ao lado dela.
		const now =
			element &&
			spots.get(comment.id)?.status !== "hidden" &&
			pointOf(element, comment.anchor);
		const onLeft = host.dataset.rail === "left";
		const isCovered = now && (onLeft ? now.x < LIST : now.x > innerWidth - LIST);
		setResolvedTab(Boolean(comment.resolvedAt));
		setView(
			listOpen && !compact && !isCovered
				? { name: "list", id: comment.id }
				: { name: "thread", id: comment.id, fromList: listOpen },
		);
	}

	// Veio da lista de outra página: abre a conversa quando os pins já têm lugar.
	useEffect(() => {
		const comment =
			waiting && comments.find((one) => one.id === waiting && pageKey(one.page) === page);
		if (!comment || !spots.has(comment.id)) return;
		remember("sessionStorage", "open", "");
		openThread(comment);
	});

	// Excluída no painel com a conversa aberta aqui: fecha, em vez de segurar a tela num vazio.
	useEffect(() => {
		if (openId && !openComment) close();
	}, [openId, openComment, close]);

	function saveName(next: string) {
		setName(next);
		remember("localStorage", "name", next);
	}

	const replace = (changed: Comment) =>
		setComments((all) => all.map((comment) => (comment.id === changed.id ? changed : comment)));

	async function sendDraft(message: NewMessage) {
		if (!draft) return;
		const created = await api.add({
			...message,
			page: addressOf(new URL(location.href)),
			pageTitle: document.title.slice(0, LIMITS.pageTitle),
			anchor: draft.anchor,
			device: {
				width: innerWidth,
				height: innerHeight,
				pixelRatio: devicePixelRatio,
				touch: navigator.maxTouchPoints > 1,
				userAgent: navigator.userAgent.slice(0, LIMITS.userAgent),
			},
		});
		// O aviso do servidor pode chegar antes desta resposta e já ter trazido o comentário.
		setComments((all) => [...all.filter((comment) => comment.id !== created.id), created]);
		setView({ name: "idle" });
	}

	function resolve(comment: Comment, resolved: boolean) {
		setFailure(null);
		api.resolve(comment.id, resolved).then(
			(changed) => {
				replace(changed);
				// Em rede lenta a resposta chega com outra conversa já aberta: essa fica.
				if (resolved && shown.current === comment.id) close();
			},
			(error: unknown) => setFailure({ id: comment.id, error }),
		);
	}

	const openCount = comments.filter((comment) => !comment.resolvedAt).length;
	const spot = openComment ? spots.get(openComment.id) : undefined;
	const draftSpot = spots.get(DRAFT);

	const talk: Talk = {
		name,
		onName: saveName,
		onReply: async (comment, reply) => replace(await api.reply(comment.id, reply)),
		onResolve: resolve,
		failure,
		drafts: drafts.current,
	};

	const panel = draft ? (
		<Panel
			key={DRAFT}
			label="Novo comentário"
			compact={compact}
			host={host}
			locate={() => locateDraft(draft)}
			spotKey={`${draftSpot?.x} ${draftSpot?.y}`}
		>
			<div class="compose">
				<MessageForm
					label="O que você quer mudar aqui?"
					action="Comentar"
					name={name}
					onName={saveName}
					onSend={sendDraft}
					focusOnOpen={!touch}
				>
					<button type="button" class="button quiet" onClick={close}>
						Cancelar
					</button>
				</MessageForm>
			</div>
		</Panel>
	) : openComment && view.name === "thread" ? (
		<Panel
			key={openComment.id}
			label={`Comentário ${openComment.number}`}
			compact={compact}
			host={host}
			locate={() =>
				spot?.status === "hidden" ? null : locate(openComment.id, openComment.anchor)
			}
			spotKey={`${spot?.status} ${spot?.x} ${spot?.y}`}
		>
			<header class="bar">
				<span class="number">{openComment.number}</span>
				<h2>Comentário</h2>
				<button type="button" class="icon" aria-label="Fechar" onClick={close}>
					<X size={18} aria-hidden="true" />
				</button>
			</header>
			<div class="scroll">
				<Conversation
					comment={openComment}
					messages={openComment.messages}
					status={spot?.status ?? "lost"}
					talk={talk}
					focusOnOpen={!touch}
				/>
			</div>
		</Panel>
	) : null;

	function toggleComment() {
		welcome();
		setView(view.name === "placing" ? { name: "idle" } : { name: "placing" });
	}

	function toggleList() {
		returnFocus.current = listOpen;
		if (!listOpen) setResolvedTab(false);
		setView(listOpen ? { name: "idle" } : { name: "list", id: null });
	}

	const notice = !welcomed && (
		<div key="welcome" class="welcome">
			<p>Este site está em revisão. Marque um ponto e diga o que quer mudar.</p>
			<button type="button" class="icon" aria-label="Fechar aviso" onClick={welcome}>
				<X size={18} aria-hidden="true" />
			</button>
		</div>
	);

	return (
		<>
			<div ref={layer} class="layer">
				{pins.map((comment) => {
					const at = spots.get(comment.id);
					if (!at || at.status === "lost" || at.status === "hidden") return null;
					return (
						<button
							key={comment.id}
							type="button"
							class="pin"
							data-open={comment.id === openId}
							data-maybe={at.status === "maybe"}
							data-resolved={Boolean(comment.resolvedAt)}
							style={{ left: `${at.x}px`, top: `${at.y}px` }}
							aria-label={`Comentário ${comment.number}: ${comment.messages[0]?.text}`}
							onClick={() => (comment.id === openId ? close() : openThread(comment))}
						>
							<span>
								{comment.resolvedAt ? (
									<Check size={16} strokeWidth={2.5} aria-hidden="true" />
								) : (
									comment.number
								)}
							</span>
						</button>
					);
				})}
				{draft && (draftSpot || drag) && (
					<DraftPin
						at={drag ?? draftSpot ?? { x: 0, y: 0 }}
						onDrag={(point) => {
							const origin = host.getBoundingClientRect();
							setDrag({ x: point.x - origin.left, y: point.y - origin.top });
							highlight(point);
						}}
						onDrop={(point) => {
							setDrag(null);
							highlight(null);
							place(point);
						}}
						locate={() => locateDraft(draft)}
					/>
				)}
				{/* Sempre aqui, gaveta ou balão: mudar de lugar recriaria o painel e apagaria o texto. */}
				<Presence>{panel}</Presence>
			</div>
			<div ref={box} class="box" hidden />

			<Presence>
				{[
					(view.name === "placing" || draft) && <div key="frame" class="frame" />,
					compact && listOpen && (
						<button
							key="scrim"
							type="button"
							class="scrim"
							aria-label="Fechar lista"
							onClick={toggleList}
						/>
					),
					listOpen && (
						<List
							key="list"
							box={list}
							comments={comments}
							page={page}
							spots={spots}
							openId={openId}
							resolved={resolvedTab}
							onTab={(resolved) => {
								setResolvedTab(resolved);
								setView({ name: "list", id: null });
							}}
							talk={talk}
							onToggle={(comment) =>
								comment.id === openId ? close() : openThread(comment)
							}
							onComment={toggleComment}
							onClose={toggleList}
						/>
					),
					!compact && !draft && !listOpen && (
						<Rail
							key="rail"
							host={host}
							launcher={launcher}
							placing={view.name === "placing"}
							openCount={openCount}
							onComment={toggleComment}
							onList={toggleList}
						>
							<Presence>{notice}</Presence>
						</Rail>
					),
					compact && view.name === "idle" && (
						<div key="dock" class="dock">
							<Presence>{notice}</Presence>
							<button
								ref={launcher}
								type="button"
								class="main"
								onClick={toggleComment}
							>
								<MessageCirclePlus size={18} aria-hidden="true" /> Comentar
							</button>
							<button
								type="button"
								class="count"
								aria-label={`Ver comentários, ${openCount} em aberto`}
								onClick={toggleList}
							>
								<ListIcon size={18} aria-hidden="true" /> {openCount}
							</button>
						</div>
					),
					view.name === "placing" && (touch || compact) && (
						<output key="placing" class="dock placing">
							<span>Toque no ponto que você quer mudar</span>
							<button
								type="button"
								class="icon"
								aria-label="Cancelar"
								onClick={close}
							>
								<X size={18} aria-hidden="true" />
							</button>
						</output>
					),
				]}
			</Presence>
			{view.name === "placing" && !touch && !compact && (
				<output ref={tip} class="cursor-tip">
					<span>Clique no que você quer mudar</span>
				</output>
			)}
		</>
	);
}

type DraftPinProps = {
	at: Point;
	onDrag: (point: Point) => void;
	onDrop: (point: Point) => void;
	locate: () => Point;
};

/** O dedo segura o corpo do pin; a ponta, que marca o lugar, fica à vista. */
function DraftPin({ at, onDrag, onDrop, locate }: DraftPinProps) {
	const grip = useRef<Point | null>(null);
	const tip = (event: PointerEvent, from: Point) => ({
		x: event.clientX - from.x,
		y: event.clientY - from.y,
	});
	return (
		<button
			type="button"
			class="pin draft"
			style={{ left: `${at.x}px`, top: `${at.y}px` }}
			aria-label="Pin novo. Arraste ou use as setas para mudar de lugar."
			// Sem isto o navegador começa um arrasto de conteúdo e cancela o gesto no primeiro movimento.
			onMouseDown={(event) => event.preventDefault()}
			onDragStart={(event) => event.preventDefault()}
			onPointerDown={(event) => {
				const point = locate();
				grip.current = { x: event.clientX - point.x, y: event.clientY - point.y };
				event.currentTarget.setPointerCapture(event.pointerId);
			}}
			onPointerMove={(event) => grip.current && onDrag(tip(event, grip.current))}
			onPointerUp={(event) => {
				if (grip.current) onDrop(tip(event, grip.current));
				grip.current = null;
			}}
			onPointerCancel={() => {
				grip.current = null;
				onDrop(locate());
			}}
			onKeyDown={(event) => {
				const step = ARROWS[event.key];
				if (!step) return;
				event.preventDefault();
				const point = locate();
				onDrop({ x: point.x + step.x, y: point.y + step.y });
			}}
		>
			<span />
			<small aria-hidden="true">Arraste para ajustar</small>
		</button>
	);
}
