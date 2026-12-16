import { randomBytes, randomUUID } from "node:crypto";
import { join } from "node:path";

import type { Overview, Project } from "@repo/panel/types";

import { readJson, writeJson } from "./files.ts";
import { openStore, type Store } from "./store.ts";

type Details = Pick<Project, "name" | "url">;

const newKey = () => randomBytes(12).toString("base64url");
const KEY_LENGTH = newKey().length;

/** O id do site de teste lembra a chave com que ele nasceu. */
const testId = (key: string) => `teste-${key}`;
const isGuessable = ({ id, key }: Project) => key.length < KEY_LENGTH || id === testId(key);

/** Todos os projetos e os comentários de cada um, numa pasta. Um servidor só por pasta. */
export function openProjects(folder: string) {
	const file = join(folder, "projects.json");
	let projects = readJson<Project[]>(file, []);
	const stores = new Map<string, Store>();
	const listeners = new Set<() => void>();

	function notify() {
		for (const listener of listeners) listener();
	}

	/** Grava antes de valer, como nos comentários. */
	function save(next: Project[]) {
		writeJson(file, next);
		projects = next;
		notify();
	}

	function change(id: string, changes: Partial<Project>): Project | null {
		const project = projects.find((one) => one.id === id);
		if (!project) return null;
		const changed = { ...project, ...changes };
		save(projects.map((one) => (one === project ? changed : one)));
		return changed;
	}

	function commentsOf(id: string): Store | null {
		if (!projects.some((project) => project.id === id)) return null;
		let store = stores.get(id);
		if (!store) {
			store = openStore(join(folder, "comments", `${id}.json`));
			store.subscribe(notify);
			stores.set(id, store);
		}
		return store;
	}

	function add(details: Details, key: string, id: string): Project {
		const createdAt = new Date().toISOString();
		const project: Project = { ...details, id, key, createdAt, connectedAt: null };
		save([...projects, project]);
		return project;
	}

	return {
		add: (details: Details) => add(details, newKey(), randomUUID()),
		/**
		 * Site de teste: a chave é fixa, para o link não mudar a cada vez que o servidor abre. O id
		 * também, para achar o projeto depois de um "Gerar novo link".
		 */
		ensure(details: Details, key: string): Project {
			const id = testId(key);
			const found = projects.find((project) => project.id === id || project.key === key);
			return found ?? add(details, key, id);
		},
		edit: (id: string, { name, url }: Details) => change(id, { name, url }),
		/** Troca a chave: o link antigo para de valer na hora, e os comentários ficam. */
		renewKey: (id: string) => change(id, { key: newKey() }),
		/** Para a internet: troca as chaves dos sites de teste e diz os nomes dos projetos. */
		renewGuessable(): string[] {
			const found = projects.filter(isGuessable);
			if (found.length > 0) {
				save(
					projects.map((one) => (found.includes(one) ? { ...one, key: newKey() } : one)),
				);
			}
			return found.map(({ name }) => name);
		},
		byKey: (key: string) => projects.find((project) => project.key === key) ?? null,
		connected(project: Project) {
			if (!project.connectedAt) change(project.id, { connectedAt: new Date().toISOString() });
		},
		commentsOf,
		overview: (): Omit<Overview, "seen"> => ({
			projects,
			comments: projects.flatMap(
				({ id }) =>
					commentsOf(id)
						?.list()
						.map((comment) => ({ ...comment, projectId: id })) ?? [],
			),
		}),
		subscribe(listener: () => void) {
			listeners.add(listener);
			return () => void listeners.delete(listener);
		},
	};
}

export type Projects = ReturnType<typeof openProjects>;
