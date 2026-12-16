import type { CSSProperties } from "react";
import { Toaster as Sonner, type ToasterProps } from "sonner";

function Toaster(props: ToasterProps) {
	return (
		<Sonner
			className="toaster group"
			toastOptions={{
				classNames: {
					// Sem isto vale a cor do tema claro, que some no escuro.
					description: "text-muted-foreground!",
					actionButton: "rounded-full! px-3! font-medium! touch:h-11! touch:px-4!",
				},
			}}
			mobileOffset={{ bottom: "calc(1rem + env(safe-area-inset-bottom))" }}
			style={
				{
					"--normal-bg": "var(--popover)",
					"--normal-text": "var(--foreground)",
					"--normal-border": "var(--border)",
					"--border-radius": "var(--radius-xl)",
				} as CSSProperties
			}
			{...props}
		/>
	);
}

export { Toaster };
