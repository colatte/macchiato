import { ChevronDownIcon, MessageSquareIcon, SearchIcon, XIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";

import { timeAgo } from "@repo/widget/ui/time.ts";

import { Button } from "@/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@/components/ui/empty";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

import { byActivity, lastActivity, matches, rowId, stageOf, type Stage } from "./comments.ts";
import { DeviceIcon } from "./device-icon.tsx";
import { SMOOTH } from "./motion.ts";
import { Initials, Unread } from "./person.tsx";
import { Link, navigate, useRoute, withParams } from "./route.tsx";
import { STAGES, StageTag } from "./stage.tsx";
import type { Overview, Project, ProjectComment } from "./types.ts";

const ALL = "todos";

type Props = {
	overview: Overview;
	/** Só os comentários deste projeto, sem o filtro de site. */
	project?: Project;
	/** Conversas com mensagem ainda não lida. */
	unread: Set<string>;
};

export function Inbox({ overview, project, unread }: Props) {
	const url = useRoute();
	const [search, setSearch] = useState("");
	const { projects } = overview;
	const chosen = STAGES.find(({ stage }) => stage === url.searchParams.get("situacao"))?.stage;
	const site = project ?? projects.find(({ id }) => id === url.searchParams.get("site"));
	const change = (changes: Record<string, string | null>) =>
		navigate(withParams(url, changes), { replace: true });

	// A régua conta dentro do site e da busca, para os números baterem com a lista.
	const found = overview.comments
		.filter((comment) => !site || comment.projectId === site.id)
		.filter((comment) => !search.trim() || matches(comment, search));
	const visible = found
		.filter((comment) => (chosen ? stageOf(comment) === chosen : !comment.resolvedAt))
		.toSorted(byActivity);

	const isFiltering = Boolean(search || chosen || (!project && site));
	function clear() {
		setSearch("");
		change({ situacao: null, site: null });
	}

	const isEmpty = !overview.comments.some(
		(comment) => !project || comment.projectId === project.id,
	);
	if (isEmpty) return <NothingOpen />;

	return (
		<>
			<Ruler
				counts={(stage) => found.filter((comment) => stageOf(comment) === stage).length}
				chosen={chosen}
				onChoose={(stage) => change({ situacao: stage })}
			/>

			<div className="flex flex-col gap-4">
				<div className="flex flex-wrap items-center gap-2">
					<div className="relative min-w-48 flex-1 sm:max-w-64">
						<SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
						<Input
							type="search"
							placeholder="Buscar"
							aria-label="Buscar por texto, pessoa, página ou #número"
							value={search}
							onChange={(event) => setSearch(event.target.value)}
							className="h-9 rounded-full pl-9"
						/>
					</div>
					{!project && projects.length > 1 && (
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button variant="outline" size="lg" className="h-9 px-3.5">
									<span className="max-w-40 truncate">
										{site?.name ?? "Todos os sites"}
									</span>
									<ChevronDownIcon
										data-icon="inline-end"
										className="text-muted-foreground"
									/>
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="start" className="min-w-48">
								<DropdownMenuRadioGroup
									value={site?.id ?? ALL}
									onValueChange={(id) => change({ site: id === ALL ? null : id })}
								>
									<DropdownMenuRadioItem value={ALL}>
										Todos os sites
									</DropdownMenuRadioItem>
									{projects.map(({ id, name }) => (
										<DropdownMenuRadioItem key={id} value={id}>
											{name}
										</DropdownMenuRadioItem>
									))}
								</DropdownMenuRadioGroup>
							</DropdownMenuContent>
						</DropdownMenu>
					)}
					{isFiltering && (
						<Button variant="ghost" onClick={clear} className="text-muted-foreground">
							<XIcon data-icon="inline-start" />
							Limpar
						</Button>
					)}
					<span className="ml-auto text-sm text-muted-foreground tabular-nums">
						{visible.length} {visible.length === 1 ? "comentário" : "comentários"}
					</span>
				</div>

				<AnimatePresence mode="wait" initial={false}>
					<motion.div
						key={visible.length ? `${chosen} ${site?.id}` : "empty"}
						initial={{ opacity: 0, y: 6 }}
						animate={{ opacity: 1, y: 0, transition: { duration: 0.25, ease: SMOOTH } }}
						exit={{ opacity: 0, transition: { duration: 0.1 } }}
					>
						{visible.length > 0 ? (
							<ul className="-mx-2 border-t">
								<AnimatePresence initial={false}>
									{visible.map((comment) => (
										<Row
											key={comment.id}
											comment={comment}
											href={withParams(url, { c: comment.id })}
											site={
												project
													? undefined
													: projects.find(
															({ id }) => id === comment.projectId,
														)?.name
											}
											isUnread={unread.has(comment.id)}
										/>
									))}
								</AnimatePresence>
							</ul>
						) : isFiltering ? (
							<NothingFound onClear={clear} />
						) : (
							<NothingOpen />
						)}
					</motion.div>
				</AnimatePresence>
			</div>
		</>
	);
}

type RulerProps = {
	counts: (stage: Stage) => number;
	chosen?: Stage;
	onChoose: (stage: Stage | null) => void;
};

function Ruler({ counts, chosen, onChoose }: RulerProps) {
	return (
		<section aria-label="Situação dos comentários" className="flex flex-col gap-4">
			<div
				aria-hidden="true"
				className="flex h-2.5 gap-1 overflow-hidden rounded-full bg-muted"
			>
				{STAGES.filter(({ stage }) => counts(stage) > 0).map(({ stage, color }) => (
					<motion.span
						key={stage}
						initial={{ flexGrow: 0 }}
						animate={{
							flexGrow: counts(stage),
							opacity: chosen && chosen !== stage ? 0.25 : 1,
						}}
						transition={{ duration: 0.6, ease: SMOOTH }}
						className={cn("basis-0 rounded-full", color)}
					/>
				))}
			</div>
			<div className="grid grid-cols-3 gap-x-4 sm:gap-x-6">
				{STAGES.map(({ stage, name, rule, color }) => {
					const isChosen = chosen === stage;
					const count = counts(stage);
					return (
						<button
							key={stage}
							type="button"
							aria-pressed={isChosen}
							onClick={() => onChoose(isChosen ? null : stage)}
							className={cn(
								"-mx-3 flex flex-col items-start gap-1 rounded-xl border border-transparent px-3 py-2.5 text-left transition-[background,opacity] outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50",
								isChosen && "border-border bg-muted/60",
								chosen && !isChosen && "opacity-50 hover:opacity-100",
							)}
						>
							<span className="flex flex-col items-start gap-x-2 gap-y-1.5 sm:flex-row sm:items-baseline">
								<span
									className={cn(
										"text-[28px] leading-none font-semibold tracking-[-0.04em] tabular-nums",
										count === 0 && "text-muted-foreground/50",
									)}
								>
									{count}
								</span>
								<span className="flex items-center gap-1.5 text-xs leading-tight font-medium whitespace-nowrap sm:text-sm">
									<span className={cn("size-2 shrink-0 rounded-full", color)} />
									{name}
								</span>
							</span>
							<span className="hidden text-xs text-muted-foreground sm:block">
								{rule}
							</span>
						</button>
					);
				})}
			</div>
		</section>
	);
}

type RowProps = {
	comment: ProjectComment;
	href: string;
	/** Nome do site, quando a lista junta mais de um. */
	site?: string;
	isUnread: boolean;
};

function Row({ comment, href, site, isUnread }: RowProps) {
	const [first, ...replies] = comment.messages;
	const moment = lastActivity(comment);
	return (
		<motion.li
			layout="position"
			initial={{ opacity: 0, y: 4 }}
			animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: SMOOTH } }}
			exit={{ opacity: 0, transition: { duration: 0.12 } }}
			className="border-b"
		>
			<Link
				id={rowId(comment)}
				href={href}
				className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 rounded-lg px-2 py-3.5 transition-colors outline-none hover:bg-muted/60 focus-visible:bg-muted active:bg-muted md:grid-cols-[auto_minmax(0,1fr)_3.5rem_9rem_5.5rem] md:gap-x-4"
			>
				<span className="relative">
					<Initials name={first?.author ?? ""} className="size-9" />
					{isUnread && (
						<Unread className="absolute -top-0.5 -right-0.5 size-2.5 ring-2 ring-background" />
					)}
				</span>
				<span className="flex min-w-0 flex-col gap-0.5">
					<span
						data-slot="row-title"
						className={cn(
							"truncate text-[15px]",
							isUnread ? "font-semibold" : "font-medium",
						)}
					>
						{first?.text}
					</span>
					<span className="truncate text-[13px] text-muted-foreground">
						{[first?.author, site, comment.pageTitle || comment.page]
							.filter(Boolean)
							.join(" · ")}
					</span>
				</span>
				<span className="hidden items-center justify-end gap-2.5 text-[13px] text-muted-foreground md:flex">
					{replies.length > 0 && (
						<span className="flex items-center gap-1 tabular-nums">
							<MessageSquareIcon aria-hidden="true" className="size-3.5" />
							{replies.length}
							<span className="sr-only">
								{replies.length === 1 ? "resposta" : "respostas"}
							</span>
						</span>
					)}
					<DeviceIcon device={comment.device} className="size-4" />
				</span>
				<span className="hidden md:block">
					<StageTag stage={stageOf(comment)} />
				</span>
				<span className="flex flex-col items-end gap-1.5 text-right text-[13px] text-muted-foreground">
					<time dateTime={moment}>{timeAgo(moment)}</time>
					<StageDot comment={comment} />
				</span>
			</Link>
		</motion.li>
	);
}

/** No celular a etiqueta não cabe: fica só a cor. */
function StageDot({ comment }: { comment: ProjectComment }) {
	const { color, name } = STAGES.find(({ stage }) => stage === stageOf(comment)) ?? {};
	return (
		<span className={cn("size-2 rounded-full md:hidden", color)}>
			<span className="sr-only">{name}</span>
		</span>
	);
}

function NothingOpen() {
	return (
		<Empty className="rounded-2xl border border-dashed py-16">
			<EmptyHeader>
				<EmptyTitle>Nada em aberto</EmptyTitle>
				<EmptyDescription>
					Quando o cliente comentar no site, aparece aqui na hora.
				</EmptyDescription>
			</EmptyHeader>
		</Empty>
	);
}

function NothingFound({ onClear }: { onClear: () => void }) {
	return (
		<Empty className="rounded-2xl border border-dashed py-12">
			<EmptyHeader>
				<EmptyTitle>Nada com esses filtros</EmptyTitle>
				<EmptyDescription>Tente outra busca ou limpe os filtros.</EmptyDescription>
			</EmptyHeader>
			<EmptyContent>
				<Button variant="outline" size="sm" onClick={onClear}>
					Limpar filtros
				</Button>
			</EmptyContent>
		</Empty>
	);
}
