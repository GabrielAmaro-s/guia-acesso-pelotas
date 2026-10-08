// Conteúdo revisado do próprio guia. Somente opções prontas: sem entrada de dados.
export const chatbotTopics = [
  {
    id: "encaminhamento",
    question: "Como vejo meu encaminhamento?",
    answer: "A consulta acontece no Gercon, o canal oficial. Este guia apenas mostra o caminho e não acessa seu encaminhamento.",
    steps: ["Abra o Gercon pelo botão abaixo.", "Siga as instruções do próprio portal oficial.", "Se não conseguir acessar, procure ajuda na sua UBS."],
    action: { label: "Abrir Gercon oficial", href: "https://saude.procempa.com.br/cidadao/#!/" }
  },
  {
    id: "medicamentos",
    question: "Como consulto medicamentos?",
    answer: "O Portal da Saúde de Pelotas tem os caminhos para pesquisar medicamentos e agendar a retirada nas farmácias municipais. O guia não consulta estoque nem faz agendamentos.",
    steps: ["Abra o Portal da Saúde pelo botão abaixo.", "Procure Pesquisa de Medicamentos ou Agendamento da Farmácia.", "Confira as orientações e informações no canal oficial."],
    action: { label: "Abrir Portal da Saúde oficial", href: "https://www.pelotas.com.br/saude" }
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
    action: { label: "Tentar abrir o Gercon", href: "https://saude.procempa.com.br/cidadao/#!/" },
    secondaryAction: { label: "Encontrar ajuda presencial", to: "/ajuda-presencial" }
  },
  {
    id: "ouvidoria",
    question: "Como falo com a Ouvidoria?",
    answer: "O guia oferece um link para o WhatsApp da Ouvidoria SUS Pelotas. A conversa e o atendimento acontecem nesse canal externo; nenhuma mensagem é enviada por este assistente.",
    steps: ["Abra o WhatsApp da Ouvidoria pelo botão abaixo.", "Confira o destinatário e siga as orientações do canal oficial."],
    action: { label: "Abrir WhatsApp da Ouvidoria", href: "https://wa.me/5553991126094" }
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
