<!-- As imagens de docs/assets são capturas do produto rodando, com clientes inventados. -->

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/marca-escuro.svg">
    <img src="docs/assets/marca-claro.svg" width="88" alt="Marca do Macchiato: a gota de um pin com o centro âmbar">
  </picture>
</p>

<h1 align="center">Macchiato</h1>

<p align="center"><strong>O cliente aponta no próprio site. Você resolve num painel só.</strong></p>

<p align="center">
Comentários com pin em cima de um site no ar. O cliente abre um link, marca o
ponto e escreve, sem criar conta nem instalar nada.
</p>

<p align="center">
  <sub>Código aberto · Roda no seu servidor · Uma linha de script no site</sub>
</p>

<br>

<p align="center">
  <img src="docs/assets/site.webp" width="860" alt="Um site em revisão, com três pins numerados e a conversa do primeiro aberta ao lado do título">
</p>

<br>

## Aponte e escreva.

O cliente clica no ponto exato e diz o que quer mudar. O pin se prende ao elemento, não à posição na
tela: ele acompanha a página em outro tamanho de janela e, quando o conteúdo muda, avisa que vale
conferir. Se o trecho sair da página, a conversa continua na lista.

<p align="center">
  <img src="docs/assets/marcar.webp" width="640" alt="Um ponto novo sendo marcado no título de uma peça, com o texto do comentário escrito ao lado">
</p>

## Do celular também.

No celular, a conversa abre embaixo, ao alcance do polegar. O comentário leva junto o aparelho e a
largura da tela de quem escreveu, para você ver o que a pessoa viu.

<p align="center">
  <img src="docs/assets/celular.webp" width="300" alt="A revisão no celular, com a conversa aberta na parte de baixo da tela">
</p>

## Todos os sites, uma fila.

O painel separa o que espera por você do que está com o cliente. O comentário novo aparece na hora, e
a resposta do cliente reabre a conversa que já estava resolvida.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/painel-escuro.webp">
    <img src="docs/assets/painel-claro.webp" width="860" alt="A caixa de entrada do painel, com os comentários de três sites e a contagem de quem falou por último">
  </picture>
</p>

Abra uma conversa para responder, resolver ou ir direto ao ponto marcado no site.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/conversa-escuro.webp">
    <img src="docs/assets/conversa-claro.webp" width="860" alt="Uma conversa aberta no painel, com o trecho marcado, as mensagens e o botão Abrir no site">
  </picture>
</p>

## Invisível para quem só visita.

Quem entra no site sem o link de revisão não vê nada. O script confere se há uma chave e para por aí:
não chama o servidor, não baixa a fonte e não mexe na página.

## Experimente

Você precisa do Node 24 ou mais novo e do pnpm.

```bash
git clone https://github.com/colatte/macchiato.git
cd macchiato
pnpm install
pnpm dev
```

O terminal mostra dois endereços: o do painel, com o código para criar o acesso, e o de um site de
teste já em revisão.

## Instale num site

1. No painel, crie um projeto com o nome e o endereço do site.
2. Cole a linha que ele mostra antes do `</body>` de todas as páginas:

    ```html
    <script src="https://seu-painel.com/__macchiato/widget.js" defer></script>
    ```

3. Publique o site e mande o link de revisão ao cliente.

Site com política de segurança de conteúdo (CSP) precisa liberar o endereço do painel em
`script-src`, `connect-src` e `font-src`. Não é preciso `'unsafe-inline'`.

## Publique o servidor

Cada commit na `main` que passa no CI vira a imagem `ghcr.io/colatte/macchiato`, com as etiquetas
`latest` e o hash do commit. O servidor só baixa e roda, com o [`compose.yaml`](compose.yaml):

```bash
docker compose up --detach --wait
docker compose logs macchiato # na primeira vez, traz o código para criar o acesso
```

- O contêiner atende na porta 4300, mas não a abre para fora: a rota até ele é do seu proxy.
- O `compose.yaml` conta com um Traefik na frente, sem outro proxy antes dele. É o Traefik que
  escreve o `x-real-ip`; com uma CDN no caminho, todos chegariam com o endereço dela.
- Para voltar a uma versão, `MACCHIATO_VERSION` com o hash do commit.
- Os dados ficam no volume `dados`. Rode uma cópia só, e nunca suba a nova antes de parar a antiga.

| Variável                   | Padrão                      | Para quê                                                                                           |
| -------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------- |
| `PORT`                     | `4300`                      | porta do `pnpm start`                                                                              |
| `MACCHIATO_DATA`           | `apps/review/.data`         | pasta dos dados, fora do git                                                                       |
| `MACCHIATO_ADDRESS_HEADER` | obrigatória no `pnpm start` | cabeçalho em que a hospedagem informa o endereço de quem chama; `nenhum` se não há proxy na frente |

> [!WARNING]
> O servidor não tem como saber se o nome em `MACCHIATO_ADDRESS_HEADER` está certo. Com o nome
> errado, ou `nenhum` atrás de um proxy, todos contam como a mesma pessoa, e as senhas erradas de um
> estranho trancam o login de todos. Use um cabeçalho que a hospedagem sobrescreva; um que ela só
> repasse qualquer um inventa.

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

### O link de revisão

- A chave no link é a única proteção do lado do cliente: quem tem o link lê, comenta, resolve e
  reabre. Excluir, só no painel. Link que vazou se troca em Editar, no projeto.
- Ao abrir a revisão, a chave sai do endereço e fica na aba. Para chamar mais alguém, mande o link
  copiado do painel: o da barra de endereços já não abre a revisão.
- O comentário guarda o endereço da página com os parâmetros, menos os de campanha (`utm_` e
  parecidos), e quem tem o link vê esse endereço.

### As conversas

- Só a resposta escrita no painel conta como sua e leva a marca "Equipe". O que você escrever direto
  no site conta como mensagem do cliente.
- Resposta do cliente reabre a conversa resolvida. A do painel, não.
- Excluir comentário ou projeto apaga do disco, sem volta.
- O aviso do sistema só funciona em `localhost` ou com HTTPS, e com o painel aberto em alguma aba.

### O acesso e os dados

- O acesso ao painel é um só. Senha perdida: apague `account.json` da pasta de dados e reinicie; os
  comentários ficam.
- Os dados são arquivos JSON lidos na subida e gravados por um processo. Dois servidores na mesma
  pasta apagam o trabalho um do outro.
- Arquivo de comentários estragado aparece como aviso no painel, e os outros projetos seguem. O
  servidor não grava por cima dele; consertado ou restaurado, os comentários voltam sem reiniciar.

## Desenvolva

```bash
pnpm dev --site padaria=../../Padaria/dist # mais um site já construído; pode repetir
pnpm build                                 # monta o painel e o widget, que o pnpm start só entrega
MACCHIATO_ADDRESS_HEADER=nenhum pnpm start # só o painel e a revisão, sem sites de teste
pnpm lint && pnpm type-check && pnpm test
```

O `pnpm start` troca a chave dos sites de teste, que é fácil de adivinhar. Se usar a mesma pasta de
dados do `pnpm dev`, os links de teste mudam.

As fronteiras entre os pacotes, as convenções e o que nunca fazer estão no [AGENTS.md](AGENTS.md).

## Licença

[MIT](LICENSE).

<br>

<p align="center">
  <sub>Feito por Victor, na <a href="https://colatte.io"><b>Colatte</b></a> · <a href="https://github.com/colatte">github.com/colatte</a></sub>
</p>
