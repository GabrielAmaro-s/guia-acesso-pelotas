# guia-acesso-pelotas

Plataforma para facilitar o acesso dos usuarios do SUS aos servicos de saude em Pelotas.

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
