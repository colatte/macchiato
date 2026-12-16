import { X } from "lucide-preact";

/** Para quem abriu o link da revisão e ela não carregou: sem isto, pareceria que nada existe. */
export function Unavailable({ onClose }: { onClose: () => void }) {
	return (
		<div class="unavailable" role="alert">
			<p>
				Não foi possível abrir a revisão. Recarregue a página e, se continuar, peça um novo
				link a quem enviou.
			</p>
			<button type="button" class="icon" aria-label="Fechar aviso" onClick={onClose}>
				<X size={18} aria-hidden="true" />
			</button>
		</div>
	);
}
