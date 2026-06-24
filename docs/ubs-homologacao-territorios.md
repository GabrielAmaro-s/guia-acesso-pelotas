# Homologação dos Territórios de UBS

Este documento organiza a revisão necessária antes de tratar a busca territorial como orientação oficial de contrarreferência.

## Territórios homologados tecnicamente

Essas unidades apareciam como território e ponto no mapa público, mas não tinham ficha correspondente na base local `ubsData.json`. Nesta etapa, elas foram homologadas tecnicamente com apoio de fontes públicas da Prefeitura e do mapa territorial.

| Status | Território no mapa | Distrito | Coordenada do ponto no mapa | Decisão |
| --- | --- | --- | --- | --- |
| Homologado | UBS Balsa | Centro Porto | -31.7787779, -52.3230237 | Associar à UBS Balsa. |
| Homologado | UBS Cohab Fragata | Fragata 1 | -31.7422273, -52.3860182 | Associar à UBS Cohab Fragata. |
| Homologado | UBS Colônia Z3 | Praias | -31.6979876, -52.156938 | Associar à UBS Colônia Z3. |
| Homologado | UBS Leocádia | Areal | -31.7507908, -52.323781 | Associar à UBS Leocádia. |
| Homologado | UBS Navegantes | Centro Porto | -31.7709529, -52.3211127 | Associar à UBS Navegantes. |
| Homologado | UBS Osório | Centro Porto | -31.7805299, -52.3500259 | Associar à UBS Osório. |
| Homologado | UBS Porto | Centro Porto | -31.7789101, -52.3363749 | Associar à UBS Porto. |
| Homologado | Posto Branco | Colônia | -31.6145485, -52.2915848 | Associar à UBS Vila Princesa como referência territorial. |

## Áreas "Limbo"

Essas áreas aparecem como polígonos no mapa, mas não devem gerar encaminhamento automático enquanto não houver confirmação da regra territorial.

Decisão atual do MVP:

- Áreas "Limbo" ficam bloqueadas para resultado automático.
- Quando um endereço cair em "Limbo", a interface deve informar que a área precisa de confirmação.
- O usuário deve receber acesso ao mapa oficial e, quando possível, à lista de UBSs do distrito relacionado.
- Nenhuma área "Limbo" deve ser convertida para uma UBS por aproximação ou inferência.

| Status | Área no mapa | Ação necessária |
| --- | --- | --- |
| Bloqueado | Limbo 1 Osório | Confirmar território correto. |
| Bloqueado | Limbo 2 Osório | Confirmar território correto. |
| Bloqueado | Limbo Areal l | Confirmar território correto. |
| Bloqueado | Limbo CSU Cruzeiro | Confirmar território correto. |
| Bloqueado | Limbo Fátima | Confirmar território correto. |
| Bloqueado | Limbo Navegantes | Confirmar território correto. |
| Bloqueado | Limbo Porto | Confirmar território correto. |
| Bloqueado | Limbo Salgado Filho | Confirmar território correto. |
| Bloqueado | Limbo Sansca | Confirmar território correto. |

## Critérios para liberar um território

Um território só deve retornar uma UBS automaticamente quando todos os itens abaixo estiverem confirmados:

- o nome oficial da UBS está definido;
- a unidade existe na base local `ubsData.json`;
- endereço, telefone e horário foram revisados;
- o polígono do mapa foi confirmado como território de referência;
- a área não está marcada como "Limbo" ou "revisão".

## Planilha mínima para validação

Para homologar com a equipe responsável, basta levantar os seguintes campos:

| Campo | Exemplo |
| --- | --- |
| Endereço pesquisado | Rua General Osório, 500 |
| Resultado esperado | UBS Porto |
| Resultado do sistema | Área em revisão: Limbo Porto |
| Situação | Corrigir área / confirmar regra / aprovado |
| Observação | Endereço está em área de divisa. |

## Roteiro de teste com endereços reais

Para validar a busca territorial, separar endereços reais em três grupos:

- Endereços centrais de cada território, que devem ter baixo risco de ambiguidade.
- Endereços em divisa de território, que devem confirmar se o polígono está correto.
- Endereços rurais, distritais ou com CEP amplo, que devem testar a qualidade da geocodificação.

Critérios de aceite:

- Resultado correto para endereços centrais.
- Resultado revisado manualmente para endereços de divisa.
- Mensagem de confirmação quando a busca cair em área "Limbo", área pendente ou fora do território mapeado.
- Nenhum endereço deve retornar uma UBS diferente apenas por ser a unidade mais próxima.

## Camada de confiança e logs

A busca pública agora classifica os resultados em três níveis:

- Alta confiança: resultado calculado em território ativo/homologado, sem sinal de ambiguidade nos candidatos de geocodificação.
- Confiança média: resultado encontrado por correspondência local, rua sem número, CEP amplo ou múltiplos territórios possíveis nos candidatos de geocodificação.
- Precisa de confirmação: área "Limbo", território bloqueado, falha de geocodificação sem correspondência local ou ausência de território.

Quando a busca gera confiança média, baixa confiança, erro ou área de revisão, o sistema registra um log local no navegador. Esse log não é enviado automaticamente para servidor. Ele pode ser baixado pela pessoa responsável para investigação.

Os logs locais registram:

- data/hora;
- texto pesquisado;
- motivo do registro;
- UBS/território retornado, quando houver;
- tipo de entrada, como CEP ou endereço;
- candidatos territoriais observados, quando disponíveis.

## Consulta de CEPs

A busca de CEPs usa uma cadeia de fontes públicas antes de cruzar o resultado com o mapa territorial:

1. BrasilAPI CEP v2.
2. ViaCEP.
3. OpenCEP.
4. Nominatim/OpenStreetMap para transformar logradouro/bairro em coordenada quando a fonte de CEP não fornecer coordenadas.

Regras aplicadas:

- CEP com hífen e sem hífen são normalizados para os mesmos 8 dígitos.
- Quando a fonte de CEP retorna logradouro e bairro, essa informação prevalece sobre o texto livre digitado.
- Se o serviço de mapas retornar outro logradouro, outro bairro ou um resultado incompatível com o CEP, a busca não indica uma UBS automaticamente.
- Nesses casos, a interface pede conferência do CEP, rua, número e bairro.

## Primeira rodada de validação

Foi criada uma rotina local de validação em `scripts/validate-ubs-addresses.mjs`. Ela consulta alguns endereços reais, cruza as coordenadas com os polígonos territoriais e atualiza `docs/ubs-validacao-enderecos.csv`.

Resumo da primeira rodada homologada:

- 13 entradas reais testadas.
- 13 resultados aprovados.
- 0 resultados em revisão.

Decisões aplicadas:

- Rua General Osório, 500: homologada pelo território do mapa como UBS Osório.
- Rua Epitácio Pessoa, 1291: homologada pela correspondência exata com o endereço da UBS Virgílio Costa na base local.
- Rua Apolinário de Porto Alegre, 290: homologada pela correspondência exata com o endereço da UBS Areal I - UCPel na base local, já que o geocodificador externo não encontrou o logradouro.
- CEP 96080-470: CEP com hífen, CEP sem hífen e "Rua Doutor Benjamin Gastal" foram homologados para retornar UBS Bom Jesus. A busca agora consulta o ViaCEP antes de geocodificar quando a entrada possui 8 dígitos de CEP.
