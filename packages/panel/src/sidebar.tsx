import {
	ChevronsUpDown,
	Inbox,
	LogOut,
	Monitor,
	Moon,
	PanelsTopLeft,
	Plus,
	Sun,
} from "lucide-preact";
import { useState } from "preact/hooks";

import { Avatar } from "@repo/widget/ui/avatar.tsx";

import { Brand } from "./brand.tsx";
import { stageOf } from "./comments.ts";
import { Popup } from "./popup.tsx";
import { Link } from "./route.tsx";
import { applyTheme, currentTheme, type Theme } from "./theme.ts";
import type { Overview } from "./types.ts";

type Props = {
	me: string;
	overview: Overview;
	path: string;
	/** Só os ícones; o nome de cada item vira dica. */
	collapsed?: boolean;
	onAdd: () => void;
	onLogout: () => void;
	/** No celular o menu é uma gaveta, que fecha ao escolher. */
	onChoose?: () => void;
};

export function Sidebar({
	me,
	overview,
	path,
	collapsed = false,
	onAdd,
	onLogout,
	onChoose,
}: Props) {
	const open = overview.comments.filter((comment) => !comment.resolvedAt);
	const waiting = open.filter((comment) => stageOf(comment) === "waiting").length;

	const item = (href: string, name: string) => ({
		href,
		class: "nav",
		onClick: onChoose,
		"aria-label": name,
		"data-tip": collapsed ? name : undefined,
		"aria-current": path === href ? ("page" as const) : undefined,
	});

	return (
		<div class="side" data-collapsed={collapsed}>
			<Link href="/" class="home" aria-label="Macchiato, início" onClick={onChoose}>
				<Brand />
			</Link>
			<nav aria-label="Painel">
				<Link
					{...item(
						"/",
						waiting
							? `Caixa de entrada, ${waiting} esperando você`
							: "Caixa de entrada",
					)}
				>
					<Inbox size={17} aria-hidden="true" />
					<span>Caixa de entrada</span>
					{waiting > 0 && <b class="count">{waiting}</b>}
				</Link>
				<Link {...item("/projetos", "Projetos")}>
					<PanelsTopLeft size={17} aria-hidden="true" />
					<span>Projetos</span>
				</Link>
				<div class="side-title">
					<h2>Sites</h2>
					<button
						type="button"
						class="icon"
						aria-label="Novo projeto"
						data-tip="Novo projeto"
						onClick={onAdd}
					>
						<Plus size={16} aria-hidden="true" />
					</button>
				</div>
				{overview.projects.map((project) => {
					const count = open.filter(({ projectId }) => projectId === project.id).length;
					return (
						<Link
							key={project.id}
							{...item(
								`/projetos/${project.id}`,
								count ? `${project.name}, ${count} em aberto` : project.name,
							)}
						>
							<Avatar name={project.name} />
							<span>{project.name}</span>
							{count > 0 && <small>{count}</small>}
						</Link>
					);
				})}
			</nav>
			<Popup
				class="person"
				side="above"
				buttonClass="me"
				label={`${me}: tema e sair`}
				tip={collapsed ? me : undefined}
				button={
					<>
						<Avatar name={me} />
						<b>{me}</b>
						<ChevronsUpDown size={15} aria-hidden="true" />
					</>
				}
			>
				<ThemeChoice />
				<button type="button" class="person-item" onClick={onLogout}>
					<LogOut size={16} aria-hidden="true" /> Sair
				</button>
			</Popup>
		</div>
	);
}

const THEMES = [
	{ theme: "light", name: "Claro", Icon: Sun },
	{ theme: "dark", name: "Escuro", Icon: Moon },
	{ theme: "system", name: "Do sistema", Icon: Monitor },
] as const;

function ThemeChoice() {
	const [chosen, setChosen] = useState<Theme>(currentTheme);
	return (
		<fieldset class="themes">
			<legend>Tema</legend>
			<div>
				{THEMES.map(({ theme, name, Icon }) => (
					<button
						key={theme}
						type="button"
						aria-label={name}
						title={name}
						aria-pressed={chosen === theme}
						onClick={() => {
							applyTheme(theme);
							setChosen(theme);
						}}
					>
						<Icon size={16} aria-hidden="true" />
					</button>
				))}
			</div>
		</fieldset>
	);
}
