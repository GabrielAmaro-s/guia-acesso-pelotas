# guia-acesso-pelotas

Plataforma para facilitar o acesso dos usuarios do SUS aos servicos de saude em Pelotas.

## Assistente do guia

O botão **Precisa de ajuda?** está disponível em todas as páginas e oferece seis
perguntas rápidas com respostas revisadas, links e leitura em voz alta quando
suportada pelo navegador. O conteúdo fica em `src/data/chatbotTopics.js`.

O assistente nunca solicita documentos ou dados pessoais. Não possui campos de
texto, upload, login ou histórico persistente; as escolhas não são enviadas para
analytics ou provedores de IA. As consultas e atendimentos acontecem nos canais
oficiais externos. Não avalia sintomas nem recomenda tratamentos.

Esta primeira versão funciona sem API ou chave. Uma futura integração com
OpenRouter deverá ocorrer no servidor, preservar as respostas locais quando
a API estiver indisponível e manter o mesmo escopo de orientação.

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
