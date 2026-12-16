// Simula o que acontece com um site entre uma rodada de revisão e a outra.
const pieces = document.querySelector(".pieces");
const changes = {
	"Reescrever os textos": () => {
		const lead = document.querySelector("main p");
		if (lead) lead.textContent = `Agora em outra versão: ${lead.textContent}`;
	},
	"Trocar a ordem das peças": () => pieces?.append(pieces.firstElementChild),
	"Pôr um aviso no topo": () => {
		const banner = document.createElement("p");
		banner.className = "banner";
		banner.textContent = "Fornada nova na sexta, a partir das 10h.";
		document.body.prepend(banner);
	},
	"Tirar a primeira peça": () => pieces?.firstElementChild?.remove(),
	"Voltar ao original": () => location.reload(),
};
const lab = document.createElement("details");
lab.className = "lab";
lab.dataset.macchiatoIgnore = "";
lab.innerHTML = "<summary>Mudar o site</summary><div></div>";
for (const [label, change] of Object.entries(changes)) {
	const button = document.createElement("button");
	button.type = "button";
	button.textContent = label;
	button.addEventListener("click", change);
	lab.lastElementChild.append(button);
}
document.body.append(lab);
