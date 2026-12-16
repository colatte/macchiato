import { useSyncExternalStore } from "react";

const QUERY = "(max-width: 767px)";

function subscribe(update: () => void) {
	const media = matchMedia(QUERY);
	media.addEventListener("change", update);
	return () => media.removeEventListener("change", update);
}

export const useIsMobile = () => useSyncExternalStore(subscribe, () => matchMedia(QUERY).matches);
