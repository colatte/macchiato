/** O servidor recusou por um motivo que a pessoa pode entender. A mensagem vai para a tela. */
export class Refused extends Error {}

export const failureText = (error: unknown, otherwise: string) =>
	error instanceof Refused ? error.message : otherwise;
