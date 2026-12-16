import type { ReactNode } from "react";

import { Separator } from "@/components/ui/separator";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

/** A área de conteúdo, igual na tela pronta e na que ainda carrega. */
export const PAGE = "flex w-full flex-col gap-8 px-5 py-7 md:px-8 md:py-9";

type FrameProps = {
	isMenuOpen: boolean;
	onMenu: (open: boolean) => void;
	children: ReactNode;
};

export function Frame({ isMenuOpen, onMenu, children }: FrameProps) {
	return (
		<TooltipProvider>
			<SidebarProvider open={isMenuOpen} onOpenChange={onMenu}>
				{children}
			</SidebarProvider>
			<Toaster duration={6000} containerAriaLabel="Avisos" />
		</TooltipProvider>
	);
}

export function TopBar({ children }: { children?: ReactNode }) {
	return (
		<header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-3 md:static md:bg-transparent md:px-5">
			<SidebarTrigger className="-ml-1 text-muted-foreground" />
			<Separator
				orientation="vertical"
				className="mr-1 data-vertical:h-4 data-vertical:self-center"
			/>
			{children}
		</header>
	);
}
