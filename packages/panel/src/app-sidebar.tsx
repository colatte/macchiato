import {
	ChevronsUpDownIcon,
	InboxIcon,
	LogOutIcon,
	MonitorIcon,
	MoonIcon,
	PanelsTopLeftIcon,
	PlusIcon,
	SunIcon,
} from "lucide-react";
import { useState } from "react";

import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuRadioGroup,
	DropdownMenuRadioItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupAction,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuBadge,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarRail,
	useSidebar,
} from "@/components/ui/sidebar";

import { Drop } from "./brand.tsx";
import { stageOf } from "./comments.ts";
import { Initials } from "./person.tsx";
import { Link } from "./route.tsx";
import { applyTheme, currentTheme, type Theme } from "./theme.ts";
import type { Overview } from "./types.ts";

type Props = {
	me: string;
	overview: Overview;
	path: string;
	onAdd: () => void;
	onLogout: () => void;
};

export function AppSidebar({ me, overview, path, onAdd, onLogout }: Props) {
	const { setOpenMobile } = useSidebar();
	// No celular o menu é uma gaveta, que fecha ao escolher.
	const close = () => setOpenMobile(false);
	const open = overview.comments.filter((comment) => !comment.resolvedAt);
	const waiting = open.filter((comment) => stageOf(comment) === "waiting").length;

	return (
		<Sidebar collapsible="icon" variant="inset">
			<SidebarHeader>
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton size="lg" asChild>
							<Link href="/" aria-label="Macchiato, início" onClick={close}>
								<span className="grid size-8 shrink-0 place-items-center">
									<Drop />
								</span>
								<span className="text-[17px] font-semibold tracking-[-0.03em] text-foreground">
									Macchiato
								</span>
							</Link>
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarHeader>

			<SidebarContent>
				<SidebarGroup>
					<SidebarMenu className="gap-1">
						<SidebarMenuItem>
							<SidebarMenuButton
								asChild
								tooltip="Caixa de entrada"
								isActive={path === "/"}
							>
								<Link
									href="/"
									aria-current={path === "/" ? "page" : undefined}
									aria-label={
										waiting
											? `Caixa de entrada, ${waiting} esperando você`
											: "Caixa de entrada"
									}
									onClick={close}
								>
									<InboxIcon />
									<span>Caixa de entrada</span>
								</Link>
							</SidebarMenuButton>
							{waiting > 0 && (
								<>
									<SidebarMenuBadge className="touch:top-3! rounded-full bg-amber font-semibold text-amber-foreground! peer-hover/menu-button:text-amber-foreground">
										{waiting}
									</SidebarMenuBadge>
									{/* Recolhido não cabe o número: fica o ponto. */}
									<span className="pointer-events-none absolute top-1 right-1 hidden size-2 rounded-full bg-amber ring-2 ring-sidebar group-data-[collapsible=icon]:block" />
								</>
							)}
						</SidebarMenuItem>
						<SidebarMenuItem>
							<SidebarMenuButton
								asChild
								tooltip="Projetos"
								isActive={path === "/projetos"}
							>
								<Link
									href="/projetos"
									aria-current={path === "/projetos" ? "page" : undefined}
									onClick={close}
								>
									<PanelsTopLeftIcon />
									<span>Projetos</span>
								</Link>
							</SidebarMenuButton>
						</SidebarMenuItem>
					</SidebarMenu>
				</SidebarGroup>

				<SidebarGroup className="before:absolute before:top-0 before:left-1/2 before:hidden before:h-px before:w-5 before:-translate-x-1/2 before:rounded-full before:bg-foreground/15 group-data-[collapsible=icon]:before:block">
					<SidebarGroupLabel>Sites</SidebarGroupLabel>
					<SidebarGroupAction
						aria-label="Novo projeto"
						title="Novo projeto"
						onClick={() => {
							close();
							onAdd();
						}}
					>
						<PlusIcon />
					</SidebarGroupAction>
					<SidebarMenu className="gap-1">
						{overview.projects.map(({ id, name }) => {
							const href = `/projetos/${id}`;
							const count = open.filter((one) => one.projectId === id).length;
							return (
								<SidebarMenuItem key={id}>
									<SidebarMenuButton
										asChild
										tooltip={name}
										isActive={path === href}
									>
										<Link
											href={href}
											aria-current={path === href ? "page" : undefined}
											aria-label={
												count ? `${name}, ${count} em aberto` : name
											}
											onClick={close}
										>
											<Initials
												name={name}
												className="-mx-0.5 size-5 rounded-md text-[11px]"
											/>
											<span>{name}</span>
										</Link>
									</SidebarMenuButton>
									{count > 0 && (
										<SidebarMenuBadge className="touch:top-3! text-muted-foreground">
											{count}
										</SidebarMenuBadge>
									)}
								</SidebarMenuItem>
							);
						})}
					</SidebarMenu>
				</SidebarGroup>
			</SidebarContent>

			<SidebarFooter className="pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
				<SidebarMenu>
					<SidebarMenuItem>
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<SidebarMenuButton
									size="lg"
									aria-label={`${me}: tema e sair`}
									className="rounded-xl"
								>
									<Initials name={me} />
									<span className="truncate font-medium text-foreground">
										{me}
									</span>
									<ChevronsUpDownIcon className="ml-auto text-muted-foreground" />
								</SidebarMenuButton>
							</DropdownMenuTrigger>
							<DropdownMenuContent
								side="top"
								align="start"
								sideOffset={8}
								className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-2xl p-1.5"
							>
								<ThemeChoice />
								<DropdownMenuSeparator />
								<DropdownMenuItem className="rounded-lg" onSelect={onLogout}>
									<LogOutIcon /> Sair
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarFooter>
			<SidebarRail />
		</Sidebar>
	);
}

const THEMES: { theme: Theme; name: string; Icon: typeof SunIcon }[] = [
	{ theme: "light", name: "Claro", Icon: SunIcon },
	{ theme: "dark", name: "Escuro", Icon: MoonIcon },
	{ theme: "system", name: "Do sistema", Icon: MonitorIcon },
];

function ThemeChoice() {
	const [chosen, setChosen] = useState(currentTheme);
	return (
		<DropdownMenuRadioGroup
			aria-label="Tema"
			value={chosen}
			onValueChange={(value) => {
				const next = THEMES.find(({ theme }) => theme === value)?.theme;
				if (!next) return;
				applyTheme(next);
				setChosen(next);
			}}
			className="mb-1.5 flex rounded-full bg-muted p-1"
		>
			{THEMES.map(({ theme, name, Icon }) => (
				<DropdownMenuRadioItem
					key={theme}
					value={theme}
					aria-label={name}
					title={name}
					// Fica aberto para comparar os temas.
					onSelect={(event) => event.preventDefault()}
					className="h-7 flex-1 justify-center transition-[color,background-color,box-shadow] duration-200 rounded-full px-0 text-muted-foreground focus:bg-foreground/8 data-checked:bg-background data-checked:text-foreground data-checked:shadow-xs focus-visible:ring-2 focus-visible:ring-ring [&>[data-slot$=indicator]]:hidden"
				>
					<Icon />
				</DropdownMenuRadioItem>
			))}
		</DropdownMenuRadioGroup>
	);
}
