// Fonte única do conteúdo de orientação do guia.
// As páginas (Início, Quando procurar), o chat e a base de conhecimento da IA
// leem daqui. Atualizou um contato ou orientação? Mude só neste arquivo.

export const CONTACTS = {
  gercon: "https://saude.procempa.com.br/cidadao/#!/",
  portalSaude: "https://www.pelotas.com.br/saude",
  ouvidoria: {
    whatsappUrl: "https://wa.me/5553991126094?text=Ol%C3%A1%2C%20gostaria%20de%20falar%20com%20a%20Ouvidoria%20do%20SUS%20Pelotas.",
    phone: "(53) 99112-6094",
    hours: "de segunda a sexta, das 8h às 14h"
  },
  samu: "192",
  cvv: "188"
};

// UBS, UPA e Pronto Socorro (página Quando procurar, caminho "Saber onde ir agora" e base da IA)
export const CARE_PLACES = [
  {
    title: "UBS",
    shortName: "UBS (postinho)",
    summary: "Consultas de rotina, vacinas, curativos, receitas e acompanhamento.",
    urgent: false,
    subtitle: "Unidade Básica de Saúde",
    badge: "Primeiro atendimento",
    description:
      "A UBS, também conhecida como postinho, é a porta de entrada preferencial do SUS. Procure a UBS para necessidades de saúde de rotina, prevenção, acompanhamento e encaminhamentos.",
    sections: [
      {
        title: "Rotina e acompanhamento",
        items: [
          "Consultas médicas e de enfermagem para avaliações gerais, sintomas leves e dores crônicas.",
          "Saúde bucal, como limpeza, tratamento de cáries, extrações e prevenção.",
          "Acompanhamento de pressão alta, diabetes, obesidade e doenças do coração ou respiratórias.",
          "Acolhimento e suporte em saúde mental."
        ]
      },
      {
        title: "Prevenção e promoção da saúde",
        items: [
          "Vacinação de crianças, adolescentes e adultos.",
          "Coleta de exame citopatológico e solicitação de mamografia conforme indicação.",
          "Planejamento familiar, preservativos, testes de gravidez e orientações.",
          "Pré-natal da gestante e pré-natal do parceiro."
        ]
      },
      {
        title: "Procedimentos e encaminhamentos",
        items: [
          "Testes rápidos para HIV, sífilis e hepatites.",
          "Teste do pezinho entre o 3º e o 5º dia de vida do recém-nascido.",
          "Curativos, procedimentos simples e retirada de medicamentos da lista municipal.",
          "Solicitação de especialistas e exames complexos, com cadastro no sistema de regulação."
        ]
      }
    ],
    note: "Se não houver risco imediato, comece pela UBS. Ela ajuda a organizar o cuidado e acompanhar seu caso."
  },
  {
    title: "UPA",
    shortName: "UPA",
    summary: "Quando não dá para esperar: febre alta, dor forte, vômito. Abre 24 horas.",
    urgent: false,
    subtitle: "Unidade de Pronto Atendimento",
    badge: "Urgência 24h",
    description:
      "Procure a UPA em situações de urgência que precisam de cuidado imediato, mas sem risco iminente de morte. A UPA funciona 24 horas, inclusive em finais de semana.",
    sections: [
      {
        title: "Quando procurar",
        items: [
          "Dor forte, febre persistente, vômitos ou diarreia que não podem esperar consulta na UBS.",
          "Sintomas agudos fora do horário de funcionamento da UBS.",
          "Casos que precisam de avaliação rápida, mas sem sinais de emergência grave.",
          "Situações classificadas como pouco urgentes ou urgentes na triagem."
        ]
      },
      {
        title: "Estrutura de urgência",
        items: [
          "Raio X e exames laboratoriais de urgência, quando necessários para diagnóstico rápido.",
          "Atendimento por demanda espontânea ou chegada por serviços pré-hospitalares.",
          "Profilaxia Pós-Exposição (PEP) em até 72 horas após situação de risco para HIV."
        ]
      }
    ],
    note: "A UPA é indicada para problemas agudos que não podem esperar, mas que não apresentam risco imediato de morte."
  },
  {
    title: "PS",
    shortName: "Pronto Socorro",
    summary: "Risco de vida: dor forte no peito, falta de ar, desmaio, acidente grave.",
    urgent: true,
    subtitle: "Pronto Socorro",
    badge: "Emergência grave",
    description:
      "O Pronto Socorro deve ser procurado em urgências e emergências de alta complexidade, quando há risco iminente de morte ou necessidade de intervenção imediata.",
    sections: [
      {
        title: "Emergências com risco de vida",
        items: [
          "Suspeita de infarto, como dor intensa no peito.",
          "Suspeita de AVC, também conhecido como derrame.",
          "Hemorragias descontroladas ou falta de ar grave.",
          "Traumas graves, acidentes de trânsito, quedas de altura, ferimentos graves ou fraturas expostas."
        ]
      },
      {
        title: "Casos de alta complexidade",
        items: [
          "Situações que exigem neurocirurgia, traumatologia, cirurgia vascular, torácica ou cardiologia pediátrica.",
          "Casos de violência sexual, inclusive para atendimento de urgência e Profilaxia Pós-Exposição.",
          "Quadros gravíssimos que exigem atendimento imediato ou cirúrgico."
        ]
      }
    ],
    note: "Em emergência grave, procure o Pronto Socorro ou acione o SAMU pelo número 192."
  }
];

export const MANCHESTER = [
  {
    color: "Vermelha",
    title: "Emergência",
    description: "Atendimento imediato."
  },
  {
    color: "Amarela",
    title: "Urgência",
    description: "Atendimento rápido."
  },
  {
    color: "Verde ou Azul",
    title: "Pouco ou não urgente",
    description: "Pode haver encaminhamento para UPA ou UBS, conforme avaliação."
  }
];

export const CARE_NARRATION = [
  "Esta página orienta quando procurar uma UBS, uma UPA ou o Pronto Socorro.",
  "A UBS é o primeiro local para consultas de rotina, prevenção, vacinação, acompanhamento de doenças crônicas, saúde bucal, saúde mental, testes rápidos, curativos, medicamentos e encaminhamentos.",
  "A UPA deve ser procurada em situações de urgência que precisam de cuidado imediato, mas sem risco iminente de morte, como dor forte, febre persistente, vômitos, diarreia ou sintomas agudos fora do horário da UBS.",
  "O Pronto Socorro deve ser procurado em emergências graves, com risco de vida, como suspeita de infarto, AVC, falta de ar grave, hemorragias, traumas importantes ou fraturas expostas.",
  "No Pronto Socorro, o atendimento segue a gravidade do caso pelo Protocolo de Manchester, e não a ordem de chegada.",
  "Em emergência grave, acione o SAMU pelo número 192."
].join(" ");

export const TASKS = [
  {
    id: "encaminhamento",
    title: "Ver meu encaminhamento",
    hint: "Consulta com especialista ou exame marcado",
    intro: "Os encaminhamentos ficam no Gercon, o site oficial da Prefeitura.",
    steps: [
      "Toque em Abrir o Gercon.",
      "Entre com o seu Cartão SUS e o código de acesso que a UBS te deu.",
      "Confira em que etapa está o seu encaminhamento."
    ],
    tip: "Não tem o código de acesso? Peça na sua UBS.",
    action: { label: "Abrir o Gercon", href: CONTACTS.gercon, track: "gercon" },
    video: true
  },
  {
    id: "remedios",
    title: "Pegar remédio na farmácia",
    hint: "Ver se tem e agendar a retirada",
    intro: "As farmácias municipais ficam no Portal da Saúde de Pelotas.",
    steps: [
      "Toque em Abrir o Portal da Saúde.",
      "Escolha Pesquisa de Medicamentos para ver se o remédio está disponível.",
      "Escolha Agendamento da Farmácia para marcar o dia de buscar."
    ],
    tip: "Ficou em dúvida sobre o remédio? A equipe da sua UBS pode confirmar.",
    action: { label: "Abrir o Portal da Saúde", href: CONTACTS.portalSaude, track: "portal-saude" }
  },
  {
    id: "ubs",
    title: "Achar minha UBS",
    hint: "Endereço, telefone e horário do postinho",
    intro: "Temos a lista das 51 UBSs de Pelotas, com endereço, telefone e horário.",
    steps: [
      "Toque em Ver as UBSs.",
      "Procure pelo seu bairro ou digite seu endereço.",
      "Se tiver dúvida no horário, ligue antes de ir."
    ],
    action: { label: "Ver as UBSs", to: "/ajuda-presencial" }
  },
  {
    id: "onde-ir",
    title: "Saber onde ir agora",
    hint: "Postinho, UPA ou Pronto Socorro",
    intro: "Cada lugar cuida de um tipo de situação:",
    places: CARE_PLACES.map((p) => ({ name: p.shortName, text: p.summary, urgent: p.urgent })),
    action: { label: "Ver todas as orientações", to: "/quando-procurar" }
  },
  {
    id: "ouvidoria",
    title: "Falar com a Ouvidoria",
    hint: "Reclamar, sugerir ou elogiar",
    intro: `A Ouvidoria do SUS Pelotas atende pelo WhatsApp, ${CONTACTS.ouvidoria.hours}.`,
    steps: [
      "Toque em Abrir o WhatsApp da Ouvidoria.",
      `Confira se a conversa é com ${CONTACTS.ouvidoria.phone}.`,
      "Conte o que aconteceu com suas palavras."
    ],
    action: {
      label: "Abrir o WhatsApp da Ouvidoria",
      href: CONTACTS.ouvidoria.whatsappUrl,
      track: "ouvidoria"
    }
  }
];

// Perguntas prontas do chat (ids usados também pela IA para sugerir botões)
export const CHAT_TOPICS = [
  {
    id: "encaminhamento",
    question: "Como vejo meu encaminhamento?",
    answer: "A consulta acontece no Gercon, o canal oficial. Este guia apenas mostra o caminho e não acessa seu encaminhamento.",
    steps: ["Abra o Gercon pelo botão abaixo.", "Siga as instruções do próprio portal oficial.", "Se não conseguir acessar, procure ajuda na sua UBS."],
    action: { label: "Abrir Gercon oficial", href: CONTACTS.gercon }
  },
  {
    id: "medicamentos",
    question: "Como consulto medicamentos?",
    answer: "O Portal da Saúde de Pelotas tem os caminhos para pesquisar medicamentos e agendar a retirada nas farmácias municipais. O guia não consulta estoque nem faz agendamentos.",
    steps: ["Abra o Portal da Saúde pelo botão abaixo.", "Procure Pesquisa de Medicamentos ou Agendamento da Farmácia.", "Confira as orientações e informações no canal oficial."],
    action: { label: "Abrir Portal da Saúde oficial", href: CONTACTS.portalSaude }
  },
  {
    id: "ubs",
    aiContext: "A página Ajuda presencial reúne a lista de UBSs e a busca da unidade de referência. A lista pode ser consultada sem preencher a busca. Dúvidas sobre o território devem ser confirmadas com a unidade ou no mapa oficial.",
    question: "Como encontro minha UBS?",
    answer: "A página Ajuda presencial reúne as UBSs e uma busca de unidade de referência. Você também pode consultar a lista de unidades sem preencher a busca. Confirme dúvidas sobre o território com a unidade ou no mapa oficial.",
    steps: ["Abra Ajuda presencial.", "Use Ver lista completa para consultar as unidades.", "Confira endereço, telefone e horário da unidade."],
    action: { label: "Ver ajuda presencial", to: "/ajuda-presencial" }
  },
  {
    id: "acesso",
    aiContext: "O acesso acontece no Gercon oficial. O guia apenas orienta a navegação e não realiza login ou recuperação de acesso. Se o problema continuar, procure orientação na sua UBS.",
    question: "Não consegui acessar o Gercon",
    answer: "O acesso é feito pelo Gercon oficial. Este guia não recupera acesso, não realiza login e nunca solicita documentos, senhas ou códigos.",
    steps: ["Tente abrir novamente o portal oficial pelo botão abaixo.", "Se o problema continuar, consulte sua UBS para receber orientação."],
    action: { label: "Tentar abrir o Gercon", href: CONTACTS.gercon },
    secondaryAction: { label: "Encontrar ajuda presencial", to: "/ajuda-presencial" }
  },
  {
    id: "ouvidoria",
    question: "Como falo com a Ouvidoria?",
    answer: "O guia oferece um link para o WhatsApp da Ouvidoria SUS Pelotas. A conversa e o atendimento acontecem nesse canal externo; nenhuma mensagem é enviada por este assistente.",
    steps: ["Abra o WhatsApp da Ouvidoria pelo botão abaixo.", "Confira o destinatário e siga as orientações do canal oficial."],
    action: { label: "Abrir WhatsApp da Ouvidoria", href: CONTACTS.ouvidoria.whatsappUrl }
  },
  {
    id: "atendimento",
    aiContext: "A página Quando procurar explica os tipos de atendimento em UBS, UPA e Pronto Socorro. Para consultar essas informações, abra a página e leia ou ouça as orientações do guia.",
    question: "Onde vejo os tipos de atendimento?",
    answer: "A página Quando procurar explica os tipos de atendimento em UBS, UPA e Pronto Socorro. Este assistente ajuda a navegar pelo guia e não avalia sintomas nem indica tratamentos.",
    steps: ["Abra a página Quando procurar.", "Leia ou ouça as orientações do guia."],
    action: { label: "Ver orientações de atendimento", to: "/quando-procurar" }
  }
];
