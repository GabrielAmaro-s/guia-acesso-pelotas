# guia-acesso-pelotas

Plataforma para facilitar o acesso dos usuarios do SUS aos servicos de saude em Pelotas.

## Assistente do guia

O botão **Precisa de ajuda?** está disponível em todas as páginas e oferece seis
perguntas rápidas com respostas revisadas, links e leitura em voz alta quando
suportada pelo navegador. O conteúdo fica em `src/data/chatbotTopics.js`.

O assistente nunca solicita documentos ou dados pessoais. Não possui campos de
texto, upload, login ou histórico persistente; as escolhas não são enviadas para
analytics. As consultas e atendimentos acontecem nos canais
oficiais externos. Não avalia sintomas nem recomenda tratamentos.

As respostas revisadas funcionam sem chave. O botão **Explicar de outro jeito com
IA** chama `/api/chat` e envia somente o ID de uma pergunta pronta. O servidor
monta o contexto com o conteúdo aprovado e chama a API HTTP do OpenRouter.
Não envia mensagens livres, histórico, dados pessoais ou documentos ao modelo.
Passos e links permanecem no conteúdo revisado, sem serem gerados pela IA.

### Configuração local do OpenRouter

Crie `.env.local` na raiz do projeto (arquivo ignorado pelo Git):

```env
OPENROUTER_API_KEY=sua-chave
OPENROUTER_MODEL=apodex/apodex-1.1-mini:free
```

Nunca use `VITE_` no nome da chave: isso a exporia no navegador. Execute
`npm run dev` e use o botão de IA em uma pergunta. A API local é servida pelo
Vite e usa o mesmo handler Node.js da função `api/chat.js` da Vercel.
`npm run preview` serve apenas o build estático e não inclui a API local.

### Configuração na Vercel após aprovação

Configure `OPENROUTER_API_KEY` e `OPENROUTER_MODEL` nas variáveis de ambiente do
projeto para os ambientes desejados e publique a branch aprovada. A função
Node.js `/api/chat` usa a chave apenas no servidor. Nenhuma chave deve ser
colocada no código ou em commits. Use Node.js 22 ou superior.

O padrão `apodex/apodex-1.1-mini:free` fixa um modelo gratuito validado.
A configuração aceita também o router `openrouter/free` ou IDs terminados em
`:free`, com preço máximo de tokens zero
e sem ativar plugins pagos. O raciocínio é desativado (`reasoning.effort: none`)
para evitar que o limite de 700 tokens seja consumido antes da explicação curta;
modelos com raciocínio obrigatório podem rejeitar essa configuração e acionar a
resposta local. A solicitação pede JSON Object para Apodex
(seu endpoint rejeita JSON Schema) e JSON Schema
para os demais modelos. Em ambos os casos, o servidor exige apenas `answer` e
aplica a mesma validação de conteúdo antes de exibir a explicação. A seleção usa provedores
com `data_collection: deny`; isso pode reduzir a disponibilidade dos modelos.
Sem chave, erro, limite do provedor, resposta cortada/rejeitada ou timeout de
20 segundos, o guia mantém a orientação local. O cliente cancela em 23 segundos
e descarta respostas de perguntas anteriores ou do painel fechado.
Os avisos distinguem demora, limite de uso e resposta recusada pela validação.
Explicações bem-sucedidas são reaproveitadas em memória no navegador durante a
visita, inclusive ao fechar e reabrir a ajuda. Recarregar a página limpa esse
cache, limitado às seis perguntas públicas. Falhas não são armazenadas e não há
tentativas automáticas que consumam a cota gratuita.

Há um limite de 10 chamadas por minuto e 2 simultâneas **por instância**,
sem coleta de IPs. Não é uma cota global: instâncias independentes reiniciam
esses contadores. Antes de ampliar o uso público, configure proteção de taxa
para `/api/chat` na hospedagem; os limites da conta OpenRouter também se aplicam.

As explicações são exibidas como texto, nunca HTML. A validação recusa formatos
inesperados, links, números e termos de solicitação de dados ou orientação
clínica. Essa defesa não garante equivalência semântica: revise gerações reais
das seis perguntas antes da publicação. As orientações originais continuam
acessíveis, inclusive quando a IA funciona. A narração usa o texto exibido.

Validação: `npm test` testa a API com provedor simulado (não consome a chave);
`npm run build` compila a interface. Um teste real exige a chave configurada.

A escolha do modelo está documentada em [Auditoria dos modelos](docs/openrouter-model-audit.md).
O script `node scripts/audit-free-models.mjs` realiza chamadas reais, consome a
cota gratuita e verifica disponibilidade e preço antes de começar. Não faz parte
dos testes automáticos. Use `--resume` para continuar uma rodada incompleta ou
`--repeat-apodex` para repetir as seis perguntas com o modelo prioritário.

Referências: [API HTTP](https://openrouter.ai/docs/quickstart),
[router gratuito](https://openrouter.ai/openrouter/free),
[controle de provedores](https://openrouter.ai/docs/guides/routing/provider-selection).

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
