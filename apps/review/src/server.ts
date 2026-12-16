import { join } from "node:path";

import { scriptFile, styleFile } from "@repo/panel/build";
import { fontFile, widgetFile } from "@repo/widget/build";

import { openAccount } from "./account.ts";
import { openAsset } from "./asset.ts";
import { createPanel } from "./panel.ts";
import { openProjects } from "./projects.ts";
import { createReview } from "./review.ts";
import { openSeen } from "./seen.ts";

/** `addressHeader`: onde a hospedagem informa o endereço de quem chama, quando há proxy na frente. */
export function openServer(data: string, addressHeader?: string) {
	const account = openAccount(join(data, "account.json"));
	const projects = openProjects(data);
	const review = createReview({
		projects,
		widget: openAsset(widgetFile),
		font: openAsset(fontFile),
		addressHeader,
	});
	const panel = createPanel({
		account,
		projects,
		seen: openSeen(join(data, "seen.json")),
		review,
		script: openAsset(scriptFile),
		style: openAsset(styleFile),
		addressHeader,
	});
	return { account, projects, review, panel };
}
