# Macchiato

Comentários com pin em cima de um site de verdade: o cliente abre um link, marca o ponto e escreve,
sem criar conta. Quem cuida dos sites responde e resolve tudo num painel só.

```bash
pnpm install
pnpm dev                                   # painel e site de teste
pnpm dev --site padaria=../../Padaria/dist # mais um site já construído; pode repetir
pnpm start                                 # só o painel e a revisão, sem sites de teste
pnpm lint && pnpm type-check && pnpm test
```

O servidor mostra os endereços ao subir. Na primeira vez, o do painel leva um código: é com ele que
se cria o acesso.

| Variável                   | Padrão              | Para quê                                                       |
| -------------------------- | ------------------- | -------------------------------------------------------------- |
| `PORT`                     | `4300`              | porta do `pnpm start`                                          |
| `MACCHIATO_DATA`           | `apps/review/.data` | pasta dos dados, fora do git                                   |
| `MACCHIATO_ADDRESS_HEADER` | nenhum              | cabeçalho em que a hospedagem informa o endereço de quem chama |

## O que saber

- O acesso ao painel é um só. Senha perdida: apague `account.json` da pasta de dados e reinicie; os
  comentários ficam.
- Atrás de um proxy, `MACCHIATO_ADDRESS_HEADER` é obrigatório: sem ele todos chegam com o mesmo
  endereço, as senhas erradas de um estranho trancam o login de todos, e os limites de envio e de
  conexão de uma pessoa valem para todas. Use um cabeçalho que a hospedagem sobrescreva; um que ela
  só repasse qualquer um inventa.
- A chave no link de revisão é a única proteção do lado do cliente: quem tem o link lê e comenta.
  Link que vazou se troca em Editar, no projeto.
- Publique com uma pasta de dados vazia: a de desenvolvimento tem projetos de teste com chave fácil
  de adivinhar.
- Os dados são arquivos JSON lidos na subida e gravados por um processo. Dois servidores na mesma
  pasta apagam o trabalho um do outro.
- Só a resposta escrita no painel conta como sua e leva a marca "Equipe". O que você escrever direto
  no site conta como mensagem do cliente.
- O aviso do sistema só funciona em `localhost` ou com HTTPS, e com o painel aberto em alguma aba.
