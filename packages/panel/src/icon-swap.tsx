import type { LucideIcon } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";

import { SMOOTH } from "./motion.ts";

/** Troca um ícone por outro no mesmo lugar e tamanho: o que está em volta não se mexe. */
export function IconSwap({ Icon, className }: { Icon: LucideIcon; className?: string }) {
	return (
		<span aria-hidden="true" data-icon="inline-start" className="grid *:[grid-area:1/1]">
			<AnimatePresence initial={false}>
				<motion.span
					key={Icon.displayName}
					initial={{ opacity: 0, scale: 0.6 }}
					animate={{ opacity: 1, scale: 1 }}
					exit={{ opacity: 0, scale: 0.6 }}
					transition={{ duration: 0.2, ease: SMOOTH }}
				>
					<Icon className={className} />
				</motion.span>
			</AnimatePresence>
		</span>
	);
}
