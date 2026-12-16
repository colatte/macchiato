# Macchiato

Comentários com pin em cima de um site no ar. O cliente abre um link, marca o ponto e escreve, sem
criar conta; quem cuida dos sites responde e resolve num painel só.

Contrato de como o código é escrito aqui. Convenção decidida com o usuário entra em uma linha, com o
porquê. Até 150 linhas. Uso, publicação, backup e limites de operação estão no `README.md`.

## Como rodar

```bash
pnpm dev                    # painel em localhost:4300, site de teste em localhost:4310
pnpm test                   # um pacote só: pnpm --filter review test
pnpm format:check && pnpm lint && pnpm type-check
```

## Estrutura

```
apps/
  review/      # servidor; do painel, importa só tipos e paths.ts (build.ts, só no dev.ts)
packages/
  panel/       # painel, em React; pode importar do widget o que não usa Preact
  widget/      # roda dentro do site do cliente, em Preact, para pesar pouco; não importa dos outros
```

- Tipos, limites e regras de endereço moram no widget (`types.ts`, `limits.ts`, `page.ts`); servidor
  e painel leem de lá, para os três não discordarem.
- A imagem de produção leva o `src` do widget, mas não o do painel: importar do painel um valor, e
  não só um tipo, passa no `pnpm dev` e quebra no contêiner.

## Nunca fazer

- Nunca tratar arquivo de dados ilegível como vazio: a gravação seguinte apagaria o que ainda dava
  para salvar.
- Nunca mudar o estado na memória antes de gravar no disco: se o disco recusa, a pessoa veria algo
  que não ficou guardado.
- Nunca usar o nome do autor como prova de quem escreveu: quem tem o link escolhe o nome. Só
  `fromPanel`, que o servidor marca, vale.
- Nunca navegar para o `page` de um comentário, nem montar link com ele, sem `staysOnSite`:
  "//outro.com" começa com barra e leva para fora do site.
- Nunca ler cookie ou sessão nas rotas `/__macchiato/`: elas aceitam qualquer origem, e isso só é
  seguro porque a chave do link é a única credencial ali.
- Nunca criar `<style>` no widget nem no painel. No widget, use `addStyle`: o `<style>` exigiria
  'unsafe-inline' na CSP do site do cliente. No painel, a CSP só aceita o `panel.css` e o nonce.

## Convenções

- Código em inglês; interface, comentários, testes e commits em português.
- O nome do teste diz o que a pessoa percebe, não a função testada.
- Erros no servidor: `HttpError` leva o status, e `null` em `sendJson` vira 404. No widget, `Refused`
  leva o texto que vai para a tela; qualquer outro erro mostra a mensagem de conexão.
- O que entra pela rede ou pelo disco passa por um esquema do Zod. Os do disco são soltos
  (`looseObject`), para uma versão antiga não apagar campo que não conhece.
- Comparar páginas é sempre com `pageKey`; guardar, com `addressOf`. O endereço guardado é o inteiro,
  porque nem toda hospedagem abre "/contato" quando o arquivo é "/contato.html".
- Testes do servidor sobem HTTP e disco de verdade; os do painel e do widget usam o happy-dom.
- Ação sem volta no painel passa pelo `Confirm`, de `confirm.tsx`.

## Gotchas

- Campo novo e obrigatório em dado gravado → arquivos antigos viram ilegíveis. Dê um `.default()` no
  esquema do disco.
- O happy-dom não calcula layout → sobreposição, posição e rolagem passam no teste e falham na tela.
  Mudança visual se confere no navegador, no computador e no celular.
- Mudança no servidor não aparece no `pnpm dev` → só o painel e o widget são remontados. Reinicie.
- O `pnpm dev` grava na mesma pasta `dist` que o `pnpm start` entrega → rode `pnpm build` antes do
  start.
- Biblioteca nova no painel que injeta `<style>` → sai sem estilo, por causa da CSP. Veja o caso do
  Sonner em `packages/panel/vite.config.ts`.
- `@font-face` dentro do shadow DOM não vale → a fonte do widget é declarada no documento.
- Efeito do React que devolve o resultado de `scrollTo` → no Chrome é uma promessa, e derruba a tela.
  Use chaves no corpo do efeito.
- Versão de pacote publicada há menos de um dia não instala → é o `minimumReleaseAge`, em
  `pnpm-workspace.yaml`.

## Decisões em aberto

- [ ] **Regra de ouro** — proposta: o widget nunca quebra nem altera o site do cliente, e nada do
      lado do link prova quem a pessoa é.
- [ ] **JSON em arquivos e conta única** — escolha definitiva ou dívida aceita por enquanto? Hoje
      impedem duas cópias do servidor e mais de uma pessoa com acesso próprio.
- [ ] **Teste em navegador real** — hoje não há; layout e toque do widget dependem de conferência à
      mão.
- [ ] **Trabalho direto na `main`** — hoje todo commit vai direto e publica a imagem como `latest`.
      Seguir assim ou passar mudança maior por PR?
- [ ] **Rota do Traefik** — o `compose.yaml` conta com ele, mas não tem rótulo nem rede. Falta dizer
      de onde vem a rota no servidor.
