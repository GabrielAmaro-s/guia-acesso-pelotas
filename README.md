# guia-acesso-pelotas

Plataforma para facilitar o acesso dos usuarios do SUS aos servicos de saude em Pelotas.
No ar em [saudedigitalpelotas.com.br](https://www.saudedigitalpelotas.com.br).

## Como rodar o projeto

Precisa do **Node.js 22 ou superior** (`node -v` para conferir).

```bash
# 1. Baixe o projeto e instale as dependências
git clone https://github.com/GabrielAmaro-s/guia-acesso-pelotas.git
cd guia-acesso-pelotas
npm install

# 2. Crie o arquivo de variáveis a partir do exemplo
cp .env.example .env.local
#    (no Windows: copy .env.example .env.local)

# 3. Abra o .env.local e cole sua chave do OpenRouter em OPENROUTER_API_KEY
#    Chave grátis em https://openrouter.ai/keys

# 4. Rode
npm run dev
```

Abra o endereço que aparecer no terminal (normalmente http://localhost:5173).
O `npm run dev` sobe o site e as APIs (`/api/conversa` e `/api/vacinas`) juntos.

Sem a chave o site também funciona: os chats respondem no modo sem IA, montando
a resposta direto da base do guia.

Outros comandos:

| Comando | O que faz |
| --- | --- |
| `npm test` | Roda os testes automatizados |
| `npm run build` | Gera a versão de produção em `dist/` |
| `npm run find:model` | Lista modelos gratuitos do OpenRouter que funcionam hoje |
| `npm run diagnose:chat` | Testa a chave e o modelo configurados |
| `npm run eval:vacinas` | Mede a classificação do orientador de vacinas com 20 frases de teste |

## Páginas

- **Início (`/`)**: o que a pessoa veio fazer, em cinco caminhos (encaminhamento,
  remédios, UBS, onde ir agora, Ouvidoria). Cada caminho abre os passos, o botão
  do site oficial e a leitura em voz alta.
- **Ajuda presencial (`/ajuda-presencial`)**: descobrir a UBS de referência pelo
  endereço ou pela localização do aparelho, lista das UBSs com horário e
  indicação de "dentro do horário agora", e mapa com o território de cada UBS.
- **Quando procurar (`/quando-procurar`)**: UBS, UPA ou Pronto Socorro, com o
  aviso de emergência (192) no topo.
- **Vacinas (`/vacinas`)**: orientador de vacinas com IA, que mostra o que falta
  pelo Calendário Nacional de Vacinação (detalhes mais abaixo).

Todo o texto de orientação (serviços, contatos, caminhos, UBS/UPA/PS) vem de
`src/data/guideContent.js`. As páginas e a base de conhecimento do chat leem
desse mesmo arquivo: atualize ali e tudo acompanha.

## Assistente (chat com IA, `/api/conversa`)

O botão **Precisa de ajuda?** abre um chat: a pessoa escreve do seu jeito e a
resposta aparece em tempo real (streaming via Server-Sent Events). As perguntas
prontas continuam como atalhos no início da conversa.

- **Contexto:** o servidor monta o prompt com o conteúdo do guia e a lista de
  UBSs (`server/guideKnowledge.js`). A IA só responde com base nisso e diz
  quando não sabe.
- **Memória:** o histórico fica só na memória do navegador nesta visita. Cada
  pedido envia as últimas 8 mensagens; nada é salvo no servidor.
- **Botões:** a IA não escreve links. Ela indica os assuntos no fim
  (`[[acoes: ubs]]`), o servidor esconde essa linha e o site mostra os botões
  revisados.
- **Segurança:** CPF, cartão SUS, telefone e e-mail são bloqueados no navegador
  e removidos no servidor. Palavras de emergência ou crise mostram um aviso fixo
  (192, 188) antes da resposta. Link, pedido de dados ou telefone fora da base
  trocam a resposta por uma mensagem segura.
- **Sem chave ou com erro:** o chat responde com as orientações revisadas. O
  motivo aparece no terminal do servidor como `[conversa] modo local: ...`.
- **Limites:** 500 caracteres por mensagem, 8 mensagens por minuto por IP,
  30 por minuto e 4 simultâneas por instância. Esses limites ficam na memória
  de cada instância; defina também um limite de gasto na chave no painel do
  OpenRouter.

### Configuração do OpenRouter

Crie `.env.local` (ou `.env`) na raiz do projeto, arquivos ignorados pelo Git:

```env
OPENROUTER_API_KEY=sua-chave
OPENROUTER_MODEL=dots-studio/dots-3-note-preview:free
```

Nunca use `VITE_` no nome da chave: isso a exporia no navegador. Na Vercel,
cadastre as mesmas duas variáveis no projeto. Só modelos gratuitos (`:free` ou
`openrouter/free`) são aceitos; sem `OPENROUTER_MODEL`, o padrão é
`openrouter/free`.

Os modelos gratuitos mudam com frequência. Dois comandos ajudam:

- `npm run diagnose:chat`: testa a chave e o modelo configurados.
- `npm run find:model`: lista os modelos gratuitos de hoje, testa cada um com as
  regras do chat e indica o mais rápido que funcionou.

O histórico da escolha de modelos está em [docs/openrouter-model-audit.md](docs/openrouter-model-audit.md).

## Orientador de vacinas (`/vacinas`, `/api/vacinas`)

A pessoa conta a idade (ou a gestação) e o que já tomou, e o orientador mostra o
que falta pelo Calendário Nacional de Vacinação 2026. A base fica em
`src/data/vaccineCalendar.js`, com a fonte de cada trecho no site do Ministério
da Saúde.

Cada mensagem passa por quatro etapas (`server/vaccineAssistant.js`):

1. **Classificação em JSON** (`server/vaccineClassifier.js`): a IA devolve
   intenção, idade, gestação, vacinas tomadas e não tomadas. O JSON é validado
   com Zod; se vier inválido, o erro volta para a IA corrigir (até 2 vezes).
   Se ainda falhar, entra um classificador local por palavras-chave.
2. **Memória**: o que a pessoa contou vira um perfil, que o navegador guarda
   durante a visita e reenvia a cada mensagem (validado no servidor). Falar de
   outra pessoa ("e minha mãe de 70?") zera o perfil.
3. **Cálculo** (`server/vaccinePlanner.js`): o que está pendente, a conferir ou
   próximo é calculado por código a partir da base, nunca pela IA.
4. **Resposta sem inventar**: a IA recebe só o plano calculado e os trechos da
   base que interessam, e indica no fim quais trechos usou. Se a resposta citar
   uma vacina que não estava no contexto, link ou pedido de dados, ela é trocada
   pelo texto montado direto do cálculo.

**Controle de tokens:** só os trechos relevantes vão no prompt (a tela mostra
quantos tokens foram enviados contra a base inteira); o histórico entra até
cerca de 900 tokens; a classificação tem limite de 300 tokens e a resposta de
450; perguntas que não precisam de IA (saudação, falta a idade, reação forte)
têm resposta fixa. O uso informado pelo OpenRouter aparece na tela, com limite
de 20 mil tokens por conversa no navegador e 40 mil por hora por IP no servidor.
Se o modelo principal falhar, tenta os de `OPENROUTER_FALLBACK_MODELS` e por
último `openrouter/free`. Sem chave, tudo funciona no modo sem IA.

Para medir a classificação com 20 frases de teste
(`tests/fixtures/vaccine-eval.json`):

```bash
npm run eval:vacinas
```

Sem chave, mede só o classificador local; com `OPENROUTER_API_KEY` no
`.env.local`, mede também o modelo e mostra os tokens gastos.

## Mapa das UBSs

O mapa (Leaflet com mapa do OpenStreetMap) só carrega quando a pessoa pede.
Ele mostra o território de cada UBS (de `src/data/ubsTerritories.json`) e, quando
houver, o ponto exato da unidade (de `src/data/ubsLocations.json`).

Para gerar ou atualizar os pontos exatos:

```bash
npm run geocode:ubs
```

O script consulta o Nominatim (OpenStreetMap), uma UBS por segundo, e grava
`src/data/ubsLocations.json`. Cada ponto só é marcado como `confirmado` quando
cai dentro do território da própria UBS; os outros ficam para revisão manual e
não aparecem no mapa. Revise o arquivo antes de publicar.

Os mapas do OpenStreetMap são gratuitos para uso leve, com a atribuição que o
mapa já mostra. Se o site tiver muito acesso, troque o endereço dos mapas em
`src/components/UbsMap.vue` por um provedor próprio.

## Deploy na Vercel

O `vercel.json` manda todas as rotas da interface para o `index.html`, para que
links diretos como `/ajuda-presencial` funcionem ao recarregar a página.
Use Node.js 22 ou superior.

## Google Analytics (GA4)

1. Crie uma propriedade GA4 no Google Analytics.
2. Copie o `Measurement ID` no formato `G-XXXXXXXXXX`.
3. Crie um arquivo `.env` na raiz do projeto com:

```env
VITE_GA_MEASUREMENT_ID=G-XXXXXXXXXX
```

4. Inicie a aplicacao com `npm run dev`.
5. Valide os eventos em Realtime no Google Analytics.

Se `VITE_GA_MEASUREMENT_ID` nao estiver definido, o tracking fica desativado automaticamente.

## Vercel Analytics

1. Abra o projeto na Vercel.
2. Em **Analytics**, habilite o Web Analytics para o projeto.
3. Faça deploy da versão mais recente.

Depois do deploy, a coleta da Vercel inicia automaticamente no ambiente publicado.
