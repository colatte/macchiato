import { MessageSquare, Search, X } from "lucide-preact";
import { useState } from "preact/hooks";

import { Avatar } from "@repo/widget/ui/avatar.tsx";
import { deviceOf } from "@repo/widget/ui/device.ts";
import { Presence } from "@repo/widget/ui/presence.tsx";
import { timeAgo } from "@repo/widget/ui/time.ts";

import { Unread } from "./bell.tsx";
import { byActivity, lastActivity, matches, stageOf, type Stage } from "./comments.ts";
import { Link, navigate, useRoute, withParams } from "./route.tsx";
import type { Overview, Project } from "./types.ts";

export const STAGES: { stage: Stage; name: string; rule: string }[] = [
	{ stage: "waiting", name: "Esperando você", rule: "o cliente falou por último" },
	{ stage: "answered", name: "Com o cliente", rule: "você falou por último" },
	{ stage: "resolved", name: "Resolvidos", rule: "nada mais a fazer" },
];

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
	const inStage = (stage: Stage) => found.filter((comment) => stageOf(comment) === stage);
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
	if (isEmpty) return <Blank isFiltering={false} />;

	return (
		<>
			<section class="ruler" aria-label="Situação dos comentários">
				<div class="bars" aria-hidden="true">
					{STAGES.map(({ stage }) => (
						<span
							key={stage}
							data-stage={stage}
							data-faded={Boolean(chosen) && chosen !== stage}
							style={{ flexGrow: inStage(stage).length }}
						/>
					))}
				</div>
				<div class="bands">
					{STAGES.map(({ stage, name, rule }) => (
						<button
							key={stage}
							type="button"
							data-stage={stage}
							aria-pressed={chosen === stage}
							onClick={() => change({ situacao: chosen === stage ? null : stage })}
						>
							<strong>{inStage(stage).length}</strong>
							<span>{name}</span>
							<small>{rule}</small>
						</button>
					))}
				</div>
			</section>

			<div class="filters">
				<label class="search">
					<Search size={16} aria-hidden="true" />
					<input
						type="search"
						placeholder="Buscar"
						aria-label="Buscar por texto, pessoa, página ou #número"
						value={search}
						onInput={(event) => setSearch(event.currentTarget.value)}
					/>
				</label>
				{!project && projects.length > 1 && (
					<select
						class="button"
						aria-label="Site"
						value={site?.id ?? ""}
						onChange={(event) => change({ site: event.currentTarget.value || null })}
					>
						<option value="">Todos os sites</option>
						{projects.map(({ id, name }) => (
							<option key={id} value={id}>
								{name}
							</option>
						))}
					</select>
				)}
				{isFiltering && (
					<button type="button" class="button quiet" onClick={clear}>
						<X size={15} aria-hidden="true" /> Limpar
					</button>
				)}
				<span class="total">
					{visible.length} {visible.length === 1 ? "comentário" : "comentários"}
				</span>
			</div>

			{visible.length === 0 ? (
				<Blank key={`${chosen}`} isFiltering={isFiltering} />
			) : (
				<div class="rows" key={`${chosen} ${site?.id}`}>
					<Presence>
						{visible.map((comment, index) => {
							const [first, ...replies] = comment.messages;
							const stage = stageOf(comment);
							const { Icon, label } = deviceOf(comment.device);
							const from = projects.find(({ id }) => id === comment.projectId);
							return (
								<div key={comment.id} class="collapse">
									<div>
										<Link
											class="row"
											data-unread={unread.has(comment.id)}
											href={withParams(url, { c: comment.id })}
											style={{ "--i": Math.min(index, 10) }}
										>
											<span class="row-who">
												<Avatar name={first?.author ?? ""} />
												{unread.has(comment.id) && <Unread />}
											</span>
											<span class="row-text">
												<b>{first?.text}</b>
												<small>
													<span>{first?.author}</span>
													{!project && <span>{from?.name}</span>}
													<span>{comment.pageTitle || comment.page}</span>
												</small>
											</span>
											<span class="row-meta">
												{replies.length > 0 && (
													<span
														aria-label={`${replies.length} ${replies.length === 1 ? "resposta" : "respostas"}`}
													>
														<MessageSquare
															size={14}
															aria-hidden="true"
														/>{" "}
														{replies.length}
													</span>
												)}
												<Icon size={15} aria-label={label} />
											</span>
											<StageTag stage={stage} />
											<time dateTime={lastActivity(comment)}>
												{timeAgo(lastActivity(comment))}
											</time>
										</Link>
									</div>
								</div>
							);
						})}
					</Presence>
				</div>
			)}
		</>
	);
}

function Blank({ isFiltering }: { isFiltering: boolean }) {
	return (
		<div class="blank">
			<b>{isFiltering ? "Nada com esses filtros" : "Nada em aberto"}</b>
			<p>
				{isFiltering
					? "Tente outra busca ou limpe os filtros."
					: "Quando o cliente comentar no site, aparece aqui na hora."}
			</p>
		</div>
	);
}

export function StageTag({ stage }: { stage: Stage }) {
	return (
		<span class="stage" data-stage={stage}>
			{stage === "resolved" ? "Resolvido" : STAGES.find((one) => one.stage === stage)?.name}
		</span>
	);
}
