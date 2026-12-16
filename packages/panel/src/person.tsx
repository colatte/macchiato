import { initialsOf } from "@repo/widget/ui/initials.ts";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

/** As iniciais de uma pessoa ou de um site. O nome está sempre escrito ao lado. */
export function Initials({ name, className }: { name: string; className?: string }) {
	return (
		<Avatar aria-hidden="true" className={cn("after:hidden", className)}>
			<AvatarFallback className="rounded-[inherit] bg-foreground/8 text-[0.7em] font-semibold text-foreground">
				{initialsOf(name)}
			</AvatarFallback>
		</Avatar>
	);
}

export function Unread({ className }: { className?: string }) {
	return (
		<span className={cn("size-2 shrink-0 rounded-full bg-amber", className)}>
			<span className="sr-only">Não lida</span>
		</span>
	);
}
