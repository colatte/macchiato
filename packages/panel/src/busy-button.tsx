import { LoaderCircleIcon, type LucideIcon } from "lucide-react";
import { useEffect, useState, type ComponentProps } from "react";

import { Button } from "@/components/ui/button";

import { IconSwap } from "./icon-swap.tsx";

const NOTICEABLE = 200;

type Props = Omit<ComponentProps<typeof Button>, "asChild"> & { busy: boolean; Icon: LucideIcon };

/** Enquanto espera, só o ícone muda: rótulo trocado muda a largura e empurra o que está em volta. */
export function BusyButton({ busy, Icon, children, ...rest }: Props) {
	// Resposta rápida não chega a mostrar o giro, que só piscaria.
	const [isSlow, setIsSlow] = useState(false);
	useEffect(() => {
		if (!busy) return;
		const timer = setTimeout(() => setIsSlow(true), NOTICEABLE);
		return () => {
			clearTimeout(timer);
			setIsSlow(false);
		};
	}, [busy]);
	return (
		<Button {...rest} aria-disabled={busy} aria-busy={busy}>
			{isSlow ? (
				<IconSwap Icon={LoaderCircleIcon} className="animate-spin" />
			) : (
				<IconSwap Icon={Icon} />
			)}
			{children}
		</Button>
	);
}
