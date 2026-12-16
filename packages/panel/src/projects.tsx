import { ArrowUpRight, Plus } from "lucide-preact";

import { Avatar } from "@repo/widget/ui/avatar.tsx";
import { timeAgo } from "@repo/widget/ui/time.ts";

import { byActivity, hostOf, lastActivity, reviewLink, snippet, stageOf } from "./comments.ts";
import { CopyButton } from "./copy-button.tsx";
import { Link } from "./route.tsx";
import type { Overview } from "./types.ts";

type Props = { overview: Overview; onAdd: () => void };

export function Projects({ overview, onAdd }: Props) {
	if (overview.projects.length === 0) {
		return (
			<div class="blank">
				<b>Nenhum projeto ainda</b>
				<p>Cadastre o primeiro site para gerar o link de revisão do cliente.</p>
				<button type="button" class="button primary" onClick={onAdd}>
					<Plus size={16} aria-hidden="true" /> Novo projeto
				</button>
			</div>
		);
	}
	return (
		<div class="cards">
			{overview.projects.map((project, index) => {
				const comments = overview.comments.filter((one) => one.projectId === project.id);
				const open = comments.filter((comment) => !comment.resolvedAt);
				const waiting = open.filter((one) => stageOf(one) === "waiting").length;
				const [last] = comments.toSorted(byActivity);
				return (
					<article
						key={project.id}
						class="project"
						style={{ "--i": Math.min(index, 10) }}
					>
						<header>
							<Avatar name={project.name} />
							<div>
								<h2>
									<Link class="cover" href={`/projetos/${project.id}`}>
										{project.name}
									</Link>
								</h2>
								<small>{hostOf(project)}</small>
							</div>
						</header>
						<p class="figures">
							<strong>{open.length}</strong> em aberto
							{waiting > 0 && (
								<span class="stage" data-stage="waiting">
									{waiting} esperando você
								</span>
							)}
						</p>
						<footer>
							<small>
								{!project.connectedAt
									? "Falta instalar no site"
									: last
										? `Último movimento ${timeAgo(lastActivity(last))}`
										: "Nenhum comentário ainda"}
							</small>
							<CopyButton text={reviewLink(project)} label="Copiar link" />
							<a
								class="icon"
								href={reviewLink(project)}
								target="_blank"
								rel="noreferrer"
								aria-label={`Abrir ${project.name} em revisão`}
								title="Abrir o site em revisão"
							>
								<ArrowUpRight size={17} aria-hidden="true" />
							</a>
						</footer>
					</article>
				);
			})}
		</div>
	);
}

/** Some sozinho quando o site chama o servidor pela primeira vez. */
export function Install() {
	return (
		<section class="install" aria-label="Instalar no site">
			<h2>Falta instalar no site</h2>
			<ol>
				<li>
					<p>
						Cole esta linha antes do <code>&lt;/body&gt;</code> de todas as páginas:
					</p>
					<div class="snippet">
						<code>{snippet()}</code>
						<CopyButton text={snippet()} label="Copiar" />
					</div>
				</li>
				<li>
					<p>
						Publique e abra o link de revisão uma vez. Este aviso some assim que o site
						responder. Quem entra sem o link não vê nada.
					</p>
				</li>
			</ol>
		</section>
	);
}
