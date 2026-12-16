import { initialsOf } from "./initials.ts";

export function Avatar({ name }: { name: string }) {
	return (
		<span class="avatar" aria-hidden="true">
			{initialsOf(name)}
		</span>
	);
}
