# Auditoria dos modelos gratuitos — 8 de outubro de 2026

## Decisão

Prioritário: `apodex/apodex-1.1-mini:free`. Foi aproximadamente duas vezes mais
rápido na mediana que `dots-studio/dots-3-note-preview:free`, preservando o conteúdo
do guia nas respostas revisadas. Dots permanece como alternativa configurável
em `OPENROUTER_MODEL`; não há troca automática para modelo pago ou novas chamadas
automáticas ao falhar. As orientações revisadas são a alternativa imediata.

## Método

Catálogo e endpoints consultados ao vivo no OpenRouter. Triagem de candidatos
gratuitos com saída JSON, raciocínio desativável e compatibilidade com a configuração
do guia. O router `openrouter/free` não foi candidato prioritário porque escolhe
modelos variáveis. Modelos sem suporte JSON declarado não foram submetidos a uma
comparação completa. Isso não é uma classificação de todos os modelos existentes.

Usamos as seis perguntas fixas, conteúdo aprovado, temperatura de 0,2, limite de
700 tokens, timeout de 20 segundos, `data_collection: deny`, preço máximo zero e
o próprio handler da aplicação. Medimos tempo total até a resposta e validação;
não é tempo até o primeiro token. Os modelos foram intercalados na primeira
rodada; Apodex teve uma segunda rodada completa. Sem cache de respostas durante
as medições. Só conteúdo público do guia, sem dados de usuários ou documentos.

Respostas e tempos estão em [Resultados brutos](openrouter-audit-results.json).
Falhas rápidas de configuração não foram consideradas respostas rápidas.

## Resultados da configuração compatível

| Modelo | Amostra | Respostas aceitas pela aplicação | Mediana dos sucessos | Maior tempo de sucesso |
| --- | --- | --- | --- | --- |
| Apodex 1.1 Mini, JSON Object | 12 | 11/12 | 1,31 s | 11,05 s |
| Dots3-Note Preview, JSON Schema | 6 | 6/6 | 2,55 s | 6,91 s |

Apodex: primeira rodada 6/6 aceitas, mediana 1,22 s. Segunda rodada 5/6
aceitas, com um pico de 11,05 s. A resposta recusada usou a expressão
“enviar sua mensagem” ao orientar contato no WhatsApp oficial. O filtro conservador
recusa o verbo enviar; portanto o guia original foi mantido. Não afrouxamos essa defesa.

Na revisão manual, as 12 respostas Apodex e 6 Dots foram coerentes com as
orientações fornecidas. Não pediram documentos, dados pessoais ou senhas,
não deram orientação clínica e não inventaram contatos, horários ou estoques.
Algumas apenas repetiram o texto original e alguns avisos do guia; a reformulação
nem sempre simplifica muito o conteúdo. Não há evidência nesta amostra de que
Apodex seja mais preciso que Dots: a vantagem medida é a velocidade habitual.

## Incompatibilidades encontradas

| Candidato | Evidência no teste | Decisão |
| --- | --- | --- |
| Apodex com JSON Schema | HTTP 400 em três tópicos; diagnóstico adicional informou suporte apenas a `json_object` | Usar JSON Object, mantendo a mesma validação local de formato e conteúdo |
| Liquid LFM2.5-2.6B | HTTP 404 em dois tópicos com as restrições atuais | Não priorizar |
| NVIDIA Nemotron 3 Super | HTTP 404 em dois tópicos com as restrições atuais | Não priorizar |
| Gemma 4 26B A4B e Gemma 4 31B | Uma chamada de triagem por modelo: HTTP 404, sem endpoint compatível com os parâmetros solicitados | Não priorizar |

Não atribuímos os erros 404 exclusivamente à política de privacidade: os
parâmetros e filtros também podem excluir endpoints. A indicação de suporte
`structured_outputs` no catálogo não garantiu que o endpoint Apodex aceitasse
JSON Schema. Adaptamos somente o formato de saída solicitado; os IDs permitidos,
entrada limitada, chave no servidor e filtros de conteúdo continuam iguais.

## Limites da conclusão

Amostra pequena em uma única janela e conta. Não estima disponibilidade futura,
percentis estáveis ou qualidade clínica. Os dois modelos tiveram respostas
corretas nesta rodada, mas o histórico anterior do Dots teve falhas intermitentes.
Os picos do Apodex mostram que a experiência ainda depende da capacidade gratuita.
As cotas são compartilhadas pela conta; trocar a chave ou modelo não aumenta a
cota diária da conta. Antes de uma adoção ampla, repetir em horários diferentes.

## Fontes oficiais

- [Catálogo atual de modelos](https://openrouter.ai/api/v1/models)
- [Apodex 1.1 Mini gratuito](https://openrouter.ai/apodex/apodex-1.1-mini:free)
- [Dots3-Note Preview gratuito](https://openrouter.ai/dots-studio/dots-3-note-preview:free)
- [Roteamento e filtros de provedores](https://openrouter.ai/docs/guides/routing/provider-selection)
- [Limites de uso e cota da chave](https://openrouter.ai/docs/api/reference/limits)
