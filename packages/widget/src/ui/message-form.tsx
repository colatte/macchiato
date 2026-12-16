import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";

import { LIMITS } from "../limits.ts";
import { failureText } from "../refused.ts";
import type { NewMessage } from "../types.ts";
import { Avatar } from "./avatar.tsx";

type Props = {
	label: string;
	action: string;
	name: string;
	/** Sem isto o nome é fixo: no painel ele vem da conta. */
	onName?: (name: string) => void;
	onSend: (message: NewMessage) => Promise<void>;
	focusOnOpen: boolean;
	/** Texto começado antes, para quem fechou e voltou. */
	draft?: string;
	onDraft?: (text: string) => void;
	/** O outro botão, ao lado do de enviar. */
	children?: ComponentChildren;
};

export function MessageForm({
	label,
	action,
	name,
	onName,
	onSend,
	focusOnOpen,
	draft = "",
	onDraft,
	children,
}: Props) {
	const [text, setText] = useState(draft);
	const [author, setAuthor] = useState(name);
	const [renaming, setRenaming] = useState(!name);
	const [isSending, setIsSending] = useState(false);
	const [failure, setFailure] = useState("");
	const field = useRef<HTMLTextAreaElement>(null);

	useEffect(() => {
		if (focusOnOpen) field.current?.focus({ preventScroll: true });
	}, [focusOnOpen]);

	useEffect(() => {
		const area = field.current;
		if (!area) return;
		area.style.height = "auto";
		area.style.height = `${area.scrollHeight}px`;
	}, [text]);

	function write(next: string) {
		setText(next);
		onDraft?.(next);
	}

	async function send(event: Event) {
		event.preventDefault();
		if (isSending) return;
		if (!text.trim()) return field.current?.focus();
		if (!author.trim()) return setRenaming(true);
		setIsSending(true);
		setFailure("");
		try {
			onName?.(author.trim());
			await onSend({ author: author.trim(), text: text.trim() });
			write("");
			setRenaming(false);
		} catch (error) {
			setFailure(
				failureText(
					error,
					"O comentário não foi enviado. Confira a conexão e tente de novo.",
				),
			);
		} finally {
			setIsSending(false);
		}
	}

	return (
		<form class="form" onSubmit={send}>
			<div class="field">
				<textarea
					ref={field}
					rows={1}
					required
					maxLength={LIMITS.message}
					aria-label={label}
					placeholder={label}
					value={text}
					onInput={(event) => write(event.currentTarget.value)}
					onKeyDown={(event) => {
						if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
							event.currentTarget.form?.requestSubmit();
						}
					}}
				/>
				{renaming && (
					<input
						required
						maxLength={LIMITS.author}
						autoComplete="name"
						aria-label="Seu nome"
						placeholder="Seu nome"
						value={author}
						onInput={(event) => setAuthor(event.currentTarget.value)}
					/>
				)}
			</div>
			{failure && (
				<p class="failure" role="alert">
					{failure}
				</p>
			)}
			<div class="foot">
				{!renaming && !onName && (
					<span class="who">
						<Avatar name={author} /> <span>{author}</span>
					</span>
				)}
				{!renaming && onName && (
					<button
						type="button"
						class="who"
						aria-label={`Comentando como ${author}. Trocar nome`}
						title="Trocar nome"
						onClick={() => setRenaming(true)}
					>
						<Avatar name={author} /> <span>{author}</span>
					</button>
				)}
				{children}
				<button
					type="submit"
					class="button primary"
					data-sending={isSending}
					aria-disabled={isSending}
					title="⌘ ou Ctrl + Enter"
				>
					{action}
				</button>
			</div>
		</form>
	);
}
