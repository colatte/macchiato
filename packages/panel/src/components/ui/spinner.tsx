import { Loader2Icon } from "lucide-react";

/** Enfeite: o texto do botão ao lado diz o que está acontecendo. */
function Spinner() {
	return <Loader2Icon aria-hidden="true" className="size-4 animate-spin" />;
}

export { Spinner };
