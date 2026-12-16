import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import type { Stage } from "./comments.ts";

export const STAGES: { stage: Stage; name: string; rule: string; color: string }[] = [
	{
		stage: "waiting",
		name: "Esperando você",
		rule: "o cliente falou por último",
		color: "bg-amber",
	},
	{
		stage: "answered",
		name: "Com o cliente",
		rule: "você falou por último",
		color: "bg-foreground",
	},
	{ stage: "resolved", name: "Resolvidos", rule: "nada mais a fazer", color: "bg-done" },
];

type Props = {
	stage: Stage;
	/** No lugar do nome da situação. */
	text?: string;
	className?: string;
};

export function StageTag({ stage, text, className }: Props) {
	const { name, color } = STAGES.find((one) => one.stage === stage) ?? {};
	return (
		<Badge variant="outline" className={cn("gap-1.5 font-normal", className)}>
			<span className={cn("size-2 shrink-0 rounded-full", color)} />
			{text ?? (stage === "resolved" ? "Resolvido" : name)}
		</Badge>
	);
}
