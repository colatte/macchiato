# Macchiato

Comentários com pin em cima de um site de verdade: o cliente abre um link, marca o ponto e escreve,
sem criar conta. Quem cuida dos sites responde e resolve tudo num painel só.

```bash
pnpm install
pnpm dev                                   # painel e site de teste
pnpm dev --site padaria=../../Padaria/dist # mais um site já construído; pode repetir
pnpm build                                 # monta o painel e o widget, que o pnpm start só entrega
MACCHIATO_ADDRESS_HEADER=nenhum pnpm start # só o painel e a revisão, sem sites de teste
pnpm lint && pnpm type-check && pnpm test
```

O servidor mostra os endereços ao subir. Na primeira vez, o do painel leva um código: é com ele que
se cria o acesso.

| Variável                   | Padrão                      | Para quê                                                                                           |
| -------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------- |
| `PORT`                     | `4300`                      | porta do `pnpm start`                                                                              |
| `MACCHIATO_DATA`           | `apps/review/.data`         | pasta dos dados, fora do git                                                                       |
| `MACCHIATO_ADDRESS_HEADER` | obrigatória no `pnpm start` | cabeçalho em que a hospedagem informa o endereço de quem chama; `nenhum` se não há proxy na frente |

## Publicar

Cada commit na `main` que passa no CI vira a imagem `ghcr.io/colatte/macchiato`, com as etiquetas
`latest` e o hash do commit. O servidor só baixa e roda, com o `compose.yaml`:

- O `compose.yaml` conta com um Traefik na frente, sem outro proxy antes dele. É o Traefik que
  escreve o `x-real-ip`; com uma CDN no caminho, todos chegariam com o endereço dela.
- Para voltar a uma versão, `MACCHIATO_VERSION` com o hash do commit.
- Os dados ficam no volume `dados`. Rode uma cópia só, e nunca suba a nova antes de parar a antiga.

### Backup

Com o servidor no ar, na pasta do `compose.yaml`:

```bash
docker compose exec -T macchiato tar -C /data -cz . > macchiato.tgz
```

A cópia leva as chaves dos links e o resumo da senha: guarde fora do servidor e longe de quem não
deve ler. Para voltar a ela, o que está no volume é apagado:

```bash
docker compose stop
docker compose run --rm -T macchiato sh -c 'rm -rf /data/* && tar -C /data -xz' < macchiato.tgz
docker compose up --detach --wait
```

## O que saber

- O acesso ao painel é um só. Senha perdida: apague `account.json` da pasta de dados e reinicie; os
  comentários ficam.
- O `pnpm start` só abre com `MACCHIATO_ADDRESS_HEADER`, mas não tem como saber se o nome está certo.
  Com o nome errado, ou `nenhum` atrás de um proxy, todos contam como a mesma pessoa, e as senhas
  erradas de um estranho trancam o login de todos. Use um cabeçalho que a hospedagem sobrescreva; um
  que ela só repasse qualquer um inventa.
- A chave no link de revisão é a única proteção do lado do cliente: quem tem o link lê, comenta,
  resolve e reabre. Excluir, só no painel. Link que vazou se troca em Editar, no projeto.
- Ao abrir a revisão, a chave sai do endereço e fica na aba. Para chamar mais alguém, mande o link
  copiado do painel: o da barra de endereços já não abre a revisão.
- O comentário guarda o endereço da página com os parâmetros, menos os de campanha (`utm_` e
  parecidos), e quem tem o link vê esse endereço.
- Site com política de segurança de conteúdo (CSP) precisa liberar o endereço do painel em
  `script-src`, `connect-src` e `font-src`. Não é preciso `'unsafe-inline'`.
- Resposta do cliente reabre a conversa resolvida. A do painel, não.
- Excluir comentário ou projeto apaga do disco, sem volta.
- O `pnpm start` troca a chave dos sites de teste, que é fácil de adivinhar. Se usar a mesma pasta de
  dados do `pnpm dev`, os links de teste mudam.
- Os dados são arquivos JSON lidos na subida e gravados por um processo. Dois servidores na mesma
  pasta apagam o trabalho um do outro.
- Arquivo de comentários estragado aparece como aviso no painel, e os outros projetos seguem. O
  servidor não grava por cima dele; consertado ou restaurado, os comentários voltam sem reiniciar.
- Só a resposta escrita no painel conta como sua e leva a marca "Equipe". O que você escrever direto
  no site conta como mensagem do cliente.
- O aviso do sistema só funciona em `localhost` ou com HTTPS, e com o painel aberto em alguma aba.
