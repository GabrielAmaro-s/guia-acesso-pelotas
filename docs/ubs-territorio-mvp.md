# MVP - Busca de UBS por Território

## Objetivo

Criar, na página de Ajuda Presencial, uma consulta para orientar pacientes e equipes sobre a UBS de referência a partir de endereço ou CEP em Pelotas.

O objetivo do recurso é apoiar a contrarreferência correta. Por isso, a regra principal deve ser territorial, não apenas por proximidade geográfica.

## Fonte inicial

- Mapa público: https://www.google.com/maps/d/u/0/viewer?mid=1D6SDvi-BRD-GIhiKeRsM6oYAgty-jDQ
- Exportação técnica analisada: KML público do Google My Maps.
- Auditoria inicial: 2026-05-27.

## Resultado da Fase 1

O mapa contém dados geográficos suficientes para iniciar um MVP por território:

- 112 itens no KML.
- 60 polígonos de território.
- 52 pontos de UBS.
- 9 pastas/camadas.

Camadas encontradas:

- Limbo
- 1 UBSs Distrito Fragata 1
- 2 UBSs Distrito Fragata 2
- 3 UBSs Distrito Três Vendas 1
- 4 UBSs Distrito Três Vendas 2
- 5 UBSs Distrito Centro Porto
- 6 UBSs Distrito Areal
- 7 UBSs Distrito Praias
- 8 UBSs Colônia
- Nomes UBSs Pelotas

## Decisão de produto

O MVP deve responder "UBS de referência pelo território", não "UBS mais próxima".

Quando um endereço cair dentro de um polígono, o sistema pode indicar a UBS associada ao território. Quando não houver correspondência clara, a interface deve informar que não foi possível identificar automaticamente e orientar o usuário a confirmar com a UBS ou com a SMS.

## Lacunas encontradas

A lista local atual do site possui 44 UBSs. O mapa possui 60 polígonos territoriais e 52 pontos de UBS. Portanto, antes da publicação oficial do recurso, será necessário homologar a relação entre:

- nome do polígono no mapa;
- nome padronizado da UBS;
- dados locais da UBS exibidos no site;
- possíveis nomes alternativos usados pela SMS.

Exemplos de diferenças que precisam de normalização:

- "UBS Guabiroba" no mapa corresponde a "Cohab Guabiroba" na lista local.
- "UBS COHAB Lindoia" no mapa corresponde a "UBAI Lindóia" na lista local.
- "UBS Areal Leste UFPel" no mapa corresponde a "Areal Fundos - UFPel" na lista local.
- "UBS CAIC Pestano" no mapa corresponde a "CAIC Pestano- UCPEL" na lista local.
- "UBS Gruppelli" no mapa corresponde a "Grupelli" na lista local.
- "UBS Predreiras" no mapa parece corresponder a "Pedreiras" na lista local.

Também existem polígonos chamados "Limbo", que parecem representar áreas territoriais que precisam de revisão antes de virarem resultado automático para o usuário.

Após a homologação técnica inicial:

- 51 territórios foram associados a uma UBS da lista local.
- 0 territórios ficaram pendentes.
- 9 territórios "Limbo" ficaram bloqueados para revisão.

Territórios homologados tecnicamente nesta etapa:

- UBS Balsa
- UBS Cohab Fragata
- UBS Colônia Z3
- UBS Leocádia
- UBS Navegantes
- UBS Osório
- UBS Porto
- Posto Branco, vinculado à UBS Vila Princesa como referência territorial.

As áreas "Limbo" continuam bloqueadas para resultado automático.

## Modelo de dados proposto

Para o MVP, criar uma base local versionada com territórios em GeoJSON simplificado:

```json
{
  "id": "ubs-arco-iris",
  "name": "UBS Arco Íris",
  "displayName": "Arco Íris",
  "sourceName": "UBS Arco Íris",
  "district": "Três Vendas 2",
  "status": "active",
  "match": {
    "ubsDataName": "Arco Íris",
    "confidence": "confirmed"
  },
  "geometry": {
    "type": "Polygon",
    "coordinates": []
  }
}
```

Campos importantes:

- `id`: identificador estável usado pelo código.
- `name`: nome padronizado do território/UBS.
- `displayName`: nome apresentado ao usuário.
- `sourceName`: nome original vindo do mapa.
- `district`: camada/distrito do mapa.
- `status`: `active`, `review`, `limbo` ou `inactive`.
- `match.ubsDataName`: nome correspondente na base local `ubsData.json`.
- `match.confidence`: `confirmed`, `alias`, `review` ou `none`.
- `geometry`: polígono usado pelo algoritmo.

## Fluxo do usuário

1. Usuário informa endereço ou CEP.
2. Sistema converte o texto em coordenada.
3. Sistema testa a coordenada contra os polígonos territoriais.
4. Se houver um território encontrado, exibe a UBS correspondente.
5. Se houver ambiguidade ou ausência de resultado, exibe orientação de confirmação.

## Regras de segurança

- Não salvar endereço pesquisado sem necessidade.
- Não prometer atendimento garantido; usar linguagem de orientação territorial.
- Exibir fonte e data da base territorial.
- Permitir abrir o mapa oficial da SMS.
- Tratar áreas "Limbo" como revisão até homologação.

## Próximas fases

1. Homologar os 8 territórios pendentes com uma fonte oficial.
2. Definir a regra de tratamento das 9 áreas "Limbo".
3. Testar endereços reais, principalmente nas divisas de território.
4. Atualizar `ubsData.json` com unidades oficiais ausentes, se confirmado pela SMS.
5. Revisar textos da interface antes da publicação pública.
