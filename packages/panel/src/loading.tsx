import { Skeleton } from "@/components/ui/skeleton";

import { PAGE } from "./frame.tsx";

const THREE = [0, 1, 2];

/** O desenho da tela enquanto os dados chegam, com as medidas dela. Só aparece se demorar. */
export function Loading({ path }: { path: string }) {
	return (
		<output
			aria-label="Carregando"
			className={`${PAGE} animate-in delay-300 duration-300 fill-mode-backwards fade-in`}
		>
			<div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
				<div className="flex flex-col gap-2">
					<Skeleton className="h-[34px] w-56" />
					<Skeleton className="h-[22px] w-72 max-w-full" />
				</div>
				{path !== "/" && <Skeleton className="h-8 w-34 rounded-full touch:h-11" />}
			</div>
			{path === "/projetos" ? (
				<div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-4">
					{THREE.map((index) => (
						<Skeleton key={index} className="h-[198px] rounded-2xl" />
					))}
				</div>
			) : (
				<>
					<div className="flex flex-col gap-4">
						<Skeleton className="h-2.5 rounded-full" />
						<div className="grid grid-cols-3 gap-x-4 sm:gap-x-6">
							{THREE.map((index) => (
								<div key={index} className="flex h-[70px] items-center">
									<Skeleton className="h-11 w-full max-w-36" />
								</div>
							))}
						</div>
					</div>
					<div className="flex flex-col gap-4">
						<Skeleton className="h-9 w-64 max-w-full rounded-full touch:h-11" />
						<div className="-mx-2 border-t">
							{THREE.map((index) => (
								<div
									key={index}
									className="flex h-[73px] items-center gap-4 border-b px-2"
								>
									<Skeleton className="size-9 shrink-0 rounded-full" />
									<div className="flex flex-1 flex-col gap-2">
										<Skeleton className="h-4 w-72 max-w-full" />
										<Skeleton className="h-3 w-44 max-w-full" />
									</div>
								</div>
							))}
						</div>
					</div>
				</>
			)}
		</output>
	);
}
