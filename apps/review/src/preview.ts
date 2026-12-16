import { HttpError, send, withErrors } from "./http.ts";
import { REVIEW, type Review } from "./review.ts";
import { readSite } from "./site.ts";

/** Um site já construído, com o widget colado: para testar a revisão sem mexer no site. */
export const createPreview = (site: string, review: Review) =>
	withErrors((request, response, pathname) => {
		if (pathname.startsWith(REVIEW)) return review(request, response, pathname);
		const file = readSite(site, pathname, `${REVIEW}widget.js`);
		if (!file) throw new HttpError(404);
		send(response, file.status, file.type, file.body);
	});
