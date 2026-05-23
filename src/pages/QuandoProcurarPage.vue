<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";

const speechSupported = ref(false);
const isSpeaking = ref(false);

const carePlaces = [
  {
    title: "UBS",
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

const manchesterItems = [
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

const narrationText = [
  "Esta página orienta quando procurar uma UBS, uma UPA ou o Pronto Socorro.",
  "A UBS é o primeiro local para consultas de rotina, prevenção, vacinação, acompanhamento de doenças crônicas, saúde bucal, saúde mental, testes rápidos, curativos, medicamentos e encaminhamentos.",
  "A UPA deve ser procurada em situações de urgência que precisam de cuidado imediato, mas sem risco iminente de morte, como dor forte, febre persistente, vômitos, diarreia ou sintomas agudos fora do horário da UBS.",
  "O Pronto Socorro deve ser procurado em emergências graves, com risco de vida, como suspeita de infarto, AVC, falta de ar grave, hemorragias, traumas importantes ou fraturas expostas.",
  "No Pronto Socorro, o atendimento segue a gravidade do caso pelo Protocolo de Manchester, e não a ordem de chegada.",
  "Em emergência grave, acione o SAMU pelo número 192."
].join(" ");

let utteranceInUse = null;

onMounted(() => {
  speechSupported.value = typeof window !== "undefined" && "speechSynthesis" in window;
});

onBeforeUnmount(() => {
  stopNarration();
});

function speakNarration() {
  if (!speechSupported.value) return;

  stopNarration();

  const utterance = new SpeechSynthesisUtterance(narrationText);
  utterance.lang = "pt-BR";
  utterance.rate = 0.9;
  utterance.pitch = 1;

  utterance.onend = () => {
    isSpeaking.value = false;
    utteranceInUse = null;
  };

  utterance.onerror = () => {
    isSpeaking.value = false;
    utteranceInUse = null;
  };

  utteranceInUse = utterance;
  window.speechSynthesis.speak(utteranceInUse);
  isSpeaking.value = true;
}

function stopNarration() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

  if (utteranceInUse) {
    window.speechSynthesis.cancel();
    utteranceInUse = null;
  }

  isSpeaking.value = false;
}
</script>

<template>
  <main id="conteudo" class="care-page">
    <section class="care-header">
      <p class="help-kicker">Orientação de atendimento</p>
      <h2>Quando procurar UBS, UPA ou Pronto Socorro?</h2>
      <p>
        Use esta página para entender qual serviço de saúde procurar conforme a situação. Em caso de
        risco de morte, chame o SAMU pelo número <strong>192</strong> ou procure atendimento de emergência.
      </p>
    </section>

    <section class="content-section audio-guide care-audio" aria-labelledby="care-audio-titulo">
      <h2 id="care-audio-titulo">Ouvir orientação</h2>
      <p>Se preferir, clique para ouvir um resumo desta página em voz alta.</p>

      <div class="audio-buttons">
        <button type="button" class="audio-play" @click="speakNarration" :disabled="!speechSupported">
          Ouvir orientação
        </button>
        <button type="button" class="audio-stop" @click="stopNarration" :disabled="!isSpeaking">
          Parar áudio
        </button>
      </div>

      <p class="audio-status" role="status" aria-live="polite">
        <span v-if="!speechSupported">Seu navegador não suporta narração automática.</span>
        <span v-else-if="isSpeaking">Narração em andamento.</span>
        <span v-else>Narração pronta para iniciar.</span>
      </p>
    </section>

    <section class="care-summary" aria-label="Resumo rápido">
      <article>
        <strong>UBS</strong>
        <span>Rotina, prevenção, acompanhamento e encaminhamentos.</span>
      </article>
      <article>
        <strong>UPA</strong>
        <span>Urgências que precisam de cuidado imediato, sem risco iminente de morte.</span>
      </article>
      <article>
        <strong>Pronto Socorro</strong>
        <span>Emergências graves, traumas importantes e risco de vida.</span>
      </article>
    </section>

    <section class="care-grid" aria-label="Serviços de saúde">
      <article v-for="place in carePlaces" :key="place.title" class="care-card">
        <div class="care-card-header">
          <div>
            <p class="care-badge">{{ place.badge }}</p>
            <h3>{{ place.title }}</h3>
            <p class="care-subtitle">{{ place.subtitle }}</p>
          </div>
        </div>

        <p class="care-description">{{ place.description }}</p>

        <div v-for="section in place.sections" :key="section.title" class="care-list-block">
          <h4>{{ section.title }}</h4>
          <ul>
            <li v-for="item in section.items" :key="item">{{ item }}</li>
          </ul>
        </div>

        <p class="care-note">{{ place.note }}</p>
      </article>
    </section>

    <section class="manchester-section" aria-labelledby="manchester-titulo">
      <div>
        <p class="help-kicker">Triagem</p>
        <h2 id="manchester-titulo">Protocolo de Manchester</h2>
        <p>
          No Pronto Socorro, o atendimento não acontece por ordem de chegada. A prioridade é definida pela
          gravidade do caso.
        </p>
      </div>

      <div class="manchester-grid">
        <article v-for="item in manchesterItems" :key="item.color" class="manchester-card">
          <strong>{{ item.color }}</strong>
          <span>{{ item.title }}</span>
          <p>{{ item.description }}</p>
        </article>
      </div>
    </section>

    <section class="care-reminder">
      <h2>Lembre-se</h2>
      <p>
        Para sintomas leves, renovação de receitas ou consultas de rotina, procure a UBS. Para sintomas
        agudos que não podem esperar, especialmente fora do horário da UBS, procure a UPA. Para sinais de
        gravidade ou risco de morte, acione o SAMU 192 ou procure o Pronto Socorro.
      </p>
      <RouterLink class="support-link" to="/">Voltar para o guia inicial</RouterLink>
    </section>
  </main>
</template>
