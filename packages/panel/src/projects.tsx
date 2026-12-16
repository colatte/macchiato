import { ArrowUpRightIcon, PlusIcon } from "lucide-react";
import { motion } from "motion/react";

import { timeAgo } from "@repo/widget/ui/time.ts";

import { Button } from "@/components/ui/button";
import {
	Empty,
	EmptyContent,
	EmptyDescription,
	EmptyHeader,
	EmptyTitle,
} from "@/components/ui/empty";

import { byActivity, hostOf, lastActivity, reviewLink, snippet, stageOf } from "./comments.ts";
import { CopyButton } from "./copy-button.tsx";
import { RISE } from "./motion.ts";
import { Initials } from "./person.tsx";
import { Link } from "./route.tsx";
import { StageTag } from "./stage.tsx";
import type { Overview, Project } from "./types.ts";

type Props = { overview: Overview; onAdd: () => void };

export function Projects({ overview, onAdd }: Props) {
	if (overview.projects.length === 0) {
		return (
			<Empty className="rounded-2xl border border-dashed py-16">
				<EmptyHeader>
					<EmptyTitle>Nenhum projeto ainda</EmptyTitle>
					<EmptyDescription>
						Cadastre o primeiro site para gerar o link de revisão do cliente.
					</EmptyDescription>
				</EmptyHeader>
				<EmptyContent>
					<Button onClick={onAdd}>
						<PlusIcon data-icon="inline-start" />
						Novo projeto
					</Button>
				</EmptyContent>
			</Empty>
		);
	}
	return (
		<motion.ul
			initial="out"
			animate="in"
			transition={{ staggerChildren: 0.04 }}
			className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-4"
		>
			{overview.projects.map((project) => {
				const comments = overview.comments.filter((one) => one.projectId === project.id);
				const open = comments.filter((comment) => !comment.resolvedAt);
				const waiting = open.filter((one) => stageOf(one) === "waiting").length;
				const [last] = comments.toSorted(byActivity);
				return (
					<motion.li
						key={project.id}
						variants={RISE}
						className="relative flex flex-col gap-5 rounded-2xl border bg-card p-5 shadow-xs transition-colors hover:border-input has-[h2_a:focus-visible]:ring-3 has-[h2_a:focus-visible]:ring-ring/50"
					>
						<div className="flex items-center gap-3">
							<Initials name={project.name} className="size-10 rounded-xl" />
							<div className="min-w-0">
								<h2 className="truncate text-[15px]">
									{/* O cartão inteiro é o link; os botões ficam por cima. */}
									<Link
										href={`/projetos/${project.id}`}
										className="outline-none after:absolute after:inset-0 after:rounded-2xl"
									>
										{project.name}
									</Link>
								</h2>
								<p className="truncate text-[13px] text-muted-foreground">
									{hostOf(project)}
								</p>
							</div>
						</div>
						<p className="flex items-center gap-3 text-sm text-muted-foreground">
							<span>
								<strong className="mr-1.5 text-[28px] leading-none font-semibold tracking-[-0.04em] text-foreground tabular-nums">
									{open.length}
								</strong>
								em aberto
							</span>
							{waiting > 0 && (
								<StageTag
									stage="waiting"
									text={`${waiting} esperando você`}
									className="ml-auto"
								/>
							)}
						</p>
						<div className="mt-auto flex items-center gap-1 border-t pt-4">
							<p className="mr-auto text-xs text-muted-foreground">
								{overview.unreadable.includes(project.id)
									? "Comentários ilegíveis"
									: !project.connectedAt
										? "Falta instalar no site"
										: last
											? `Último movimento ${timeAgo(lastActivity(last))}`
											: "Nenhum comentário ainda"}
							</p>
							<CopyButton
								text={reviewLink(project)}
								label="Copiar link"
								variant="ghost"
								size="sm"
								className="relative"
							/>
							<Button variant="ghost" size="icon-sm" asChild className="relative">
								<a
									href={reviewLink(project)}
									target="_blank"
									rel="noreferrer"
									aria-label={`Abrir ${project.name} em revisão`}
									title="Abrir o site em revisão"
								>
									<ArrowUpRightIcon />
								</a>
							</Button>
						</div>
					</motion.li>
				);
			})}
		</motion.ul>
	);
}

/** Arquivo de comentários que o servidor não leu: sem isto, pareceria que o cliente não escreveu. */
export function Unreadable({ projects }: { projects: Project[] }) {
	return (
		<section
			role="alert"
			className="flex flex-col gap-2 rounded-2xl bg-note p-5 text-sm text-note-foreground md:p-6"
		>
			<h2 className="text-[15px] text-foreground">Comentários que não puderam ser lidos</h2>
			<p>
				O arquivo abaixo está estragado na pasta de dados do servidor. Nada foi apagado:
				conserte ou restaure o arquivo, e os comentários voltam.
			</p>
			<ul className="flex flex-col gap-1">
				{projects.map(({ id, name }) => (
					<li key={id} className="wrap-anywhere">
						{name}: <code className="font-mono text-[0.92em]">comments/{id}.json</code>
					</li>
				))}
			</ul>
		</section>
	);
}

/** Some sozinho quando o site chama o servidor pela primeira vez. */
export function Install() {
	return (
		<section
			aria-label="Instalar no site"
			className="flex flex-col gap-3 rounded-2xl bg-note p-5 text-sm text-note-foreground md:p-6"
		>
			<h2 className="text-[15px] text-foreground">Falta instalar no site</h2>
			<ol className="flex list-decimal flex-col gap-4 pl-5">
				<li>
					Cole esta linha antes do{" "}
					<code className="font-mono text-[0.92em]">&lt;/body&gt;</code> de todas as
					páginas:
					<div className="mt-2 flex items-center gap-2 rounded-xl bg-background py-1.5 pr-1.5 pl-3.5 text-foreground">
						<code
							data-slot="snippet"
							className="no-scrollbar min-w-0 flex-1 overflow-x-auto font-mono text-[13px] whitespace-nowrap"
						>
							{snippet()}
						</code>
						<CopyButton text={snippet()} label="Copiar" size="sm" />
					</div>
				</li>
				<li>
					Publique e abra o link de revisão uma vez. Este aviso some assim que o site
					responder. Quem entra sem o link não vê nada.
				</li>
			</ol>
			<p>
				Se o site usa uma política de segurança de conteúdo (CSP), libere{" "}
				<code className="font-mono text-[0.92em]">{location.origin}</code> em{" "}
				<code className="font-mono text-[0.92em]">script-src</code>,{" "}
				<code className="font-mono text-[0.92em]">connect-src</code> e{" "}
				<code className="font-mono text-[0.92em]">font-src</code>. Sem isso o navegador
				bloqueia a revisão.
			</p>
		</section>
	);
}
