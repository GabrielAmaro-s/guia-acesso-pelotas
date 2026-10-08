<script setup>
import { onBeforeUnmount, onMounted, ref } from "vue";
import GuideTopic from "../components/GuideTopic.vue";
import { trackAnalyticsEvent } from "../services/analytics";

const healthPortalUrl2 = "https://saude.procempa.com.br/cidadao/#!/";
const healthPortalUrl = "https://www.pelotas.com.br/saude";
const ombudsmanWhatsAppUrl =
  "https://wa.me/5553991126094?text=Ol%C3%A1%2C%20gostaria%20de%20falar%20com%20a%20Ouvidoria%20do%20SUS%20Pelotas.";
const bannerSrc = "/images/banner-pelotas.png";
const whatsAppLogoSrc = "/images/logo-whatsapp.png";
const videoSrc = "/videos/guia-portal-ubs.mp4";
const captionsSrc = "/videos/guia-portal-ubs.vtt";

const speechSupported = ref(false);
const isSpeaking = ref(false);
const activeSection = ref("introducao");

const sectionNavItems = [
  { id: "introducao", label: "Visão geral" },
  { id: "audio", label: "Ouvir instruções" },
  { id: "inicio", label: "Antes de começar" },
  { id: "video", label: "Vídeo explicativo" },
  { id: "passos", label: "Passo a passo" },
  { id: "acesso-rapido", label: "Acesso ao portal" },
  { id: "quando-procurar", label: "Quando procurar" },
  { id: "suporte", label: "Ajuda presencial" }
];

const topics = [
  {
    title: "• Ver encaminhamentos no Gercon",
    description: "Use este caminho para visualizar seus encaminhamentos.",
    steps: [
      "Clique em Acessar Gercon.",
      "Tenha em mãos o Cartão do Sus e o código de acesso.",
      "Confira o andamento do seu encaminhamento."
    ],
    hint: "Tenha Cartão do SUS e código de acesso em mãos para agilizar."
  },
  {
    title: "• Portal da Saúde de Pelotas",
    description: "Consulte horários e locais de Farmácias Municipais, pesquisas de medicamentos",
    steps: [
      "Clique em Acessar Portal da Saúde.",
      "Selecione Agendamento da Farmácia para agendar retirada de medicamentos",
      "Selecione Pesquisa de Medicamentos para verificar estoque nas farmácias municipais",
      "Confirme as informações do atendimento."
    ],
    hint: "Se tiver dúvidas, peça confirmação na sua UBS."
  },
  {
    title: "• Falar com a Ouvidoria SUS pelo WhatsApp",
    description: "Use este contato para registrar reclamações, sugestões ou dúvidas sobre o SUS em Pelotas.",
    steps: [
      "Clique em Ouvidoria SUS WhatsApp.",
      "O WhatsApp abrirá uma conversa com o número (53) 99112-6094.",
      "Envie sua mensagem de segunda a sexta-feira, das 8h às 14h."
    ],
    hint: "Tenha CPF, Cartão SUS e dados do atendimento em mãos para facilitar o registro."
  },
  {
    title: "• Repetir o processo quando precisar",
    description: "Este guia pode ser consultado sempre que necessário.",
    steps: [
      "Volte para esta página quando quiser.",
      "Assista ao vídeo novamente ou use o botão de áudio.",
      "Use os botões de acesso para abrir os portais oficiais ou o WhatsApp da Ouvidoria."
    ],
    hint: "Compartilhe este guia com familiares e cuidadores."
  }
];

const narrationText = [
  "Este guia ajuda você a acessar os serviços oficiais de saúde de Pelotas com calma e segurança.",
  "Para acompanhar encaminhamentos, use o botão Acessar Gercon.",
  "Para consultar medicamentos e informações das farmácias municipais, use o botão Acessar Portal da Saúde.",
  "Para dúvidas, sugestões ou reclamações, use o botão Ouvidoria SUS WhatsApp.",
  "Na página Ajuda presencial, você pode encontrar sua UBS. Na página Quando procurar, você encontra orientações sobre os tipos de atendimento.",
  "Este guia não realiza login e nunca solicita documentos, senhas ou códigos de acesso.",
  "As consultas e os atendimentos acontecem nos canais oficiais. Se precisar de ajuda para navegar, abra o botão Precisa de ajuda."
].join(" ");

let utteranceInUse = null;
let sectionObserver = null;

onMounted(() => {
  speechSupported.value = typeof window !== "undefined" && "speechSynthesis" in window;
  setupSectionObserver();
});

onBeforeUnmount(() => {
  stopInstructions();
  sectionObserver?.disconnect();
});

function setupSectionObserver() {
  const elements = sectionNavItems
    .map((item) => document.getElementById(item.id))
    .filter(Boolean);

  if (!elements.length) return;

  sectionObserver = new IntersectionObserver(
    (entries) => {
      const visibleEntries = entries
        .filter((entry) => entry.isIntersecting)
        .sort((entryA, entryB) => entryB.intersectionRatio - entryA.intersectionRatio);

      if (visibleEntries.length) {
        activeSection.value = visibleEntries[0].target.id;
      }
    },
    {
      root: null,
      rootMargin: "-20% 0px -55% 0px",
      threshold: [0.2, 0.45, 0.7]
    }
  );

  elements.forEach((element) => sectionObserver.observe(element));
}

function speakInstructions() {
  if (!speechSupported.value) return;

  stopInstructions();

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

function stopInstructions() {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  if (utteranceInUse) {
    window.speechSynthesis.cancel();
    utteranceInUse = null;
  }
  isSpeaking.value = false;
}

function trackPortalClick(portalName, section) {
  trackAnalyticsEvent("portal_access_click", {
    portal_name: portalName,
    section,
    page: "home"
  });
}

function trackOmbudsmanClick(section) {
  trackAnalyticsEvent("ombudsman_whatsapp_click", {
    channel: "whatsapp",
    section,
    page: "home"
  });
}

function handleSpeakInstructionsClick() {
  trackAnalyticsEvent("audio_guide_action", {
    action: "play",
    page: "home"
  });
  speakInstructions();
}

function handleStopInstructionsClick() {
  trackAnalyticsEvent("audio_guide_action", {
    action: "stop",
    page: "home"
  });
  stopInstructions();
}

function trackHelpPageClick() {
  trackAnalyticsEvent("navigation_click", {
    destination: "ajuda-presencial",
    page: "home",
    section: "suporte"
  });
}

function trackCareGuideClick() {
  trackAnalyticsEvent("navigation_click", {
    destination: "quando-procurar",
    page: "home",
    section: "quando-procurar"
  });
}
</script>

<template>
  <section
    id="introducao"
    class="banner-hero"
    :style="{ backgroundImage: `linear-gradient(90deg, rgba(11, 33, 52, 0.78), rgba(11, 33, 52, 0.28)), url('${bannerSrc}')` }"
    aria-labelledby="banner-titulo"
  >
    <div class="banner-content">
      <p class="banner-kicker">Guia prático, intuitivo e sem complicação</p>
      <h2 id="banner-titulo">Acesse seus encaminhamentos com clareza e segurança</h2>
      <p>
        Este guia foi pensado para facilitar o uso por usuários do SUS. Você encontra instruções simples e
        botões diretos para abrir o portais oficiais de saúde do município.
      </p>
      <div class="banner-actions">
        <a
          class="action-button primary"
          :href="healthPortalUrl2"
          target="_blank"
          rel="noopener noreferrer"
          @click="trackPortalClick('gercon', 'banner')"
        >
          Acessar Gercon
        </a>
        <a
          class="action-button secondary"
          :href="healthPortalUrl"
          target="_blank"
          rel="noopener noreferrer"
          @click="trackPortalClick('portal-saude', 'banner')"
        >
          Acessar Portal da Saúde
        </a>
        <a
          class="action-button whatsapp"
          :href="ombudsmanWhatsAppUrl"
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Falar com a Ouvidoria do SUS Pelotas pelo WhatsApp"
          @click="trackOmbudsmanClick('banner')"
        >
          <img class="button-icon" :src="whatsAppLogoSrc" alt="" aria-hidden="true" />
          Ouvidoria SUS WhatsApp
        </a>
      </div>
    </div>
  </section>

  <div class="content-layout">
    <aside class="topics-sidebar" aria-label="Tópicos desta página">
      <p class="sidebar-title">Tópicos do guia</p>
      <a
        v-for="item in sectionNavItems"
        :key="item.id"
        :href="`#${item.id}`"
        :class="{ active: activeSection === item.id }"
      >
        {{ item.label }}
      </a>
    </aside>

    <main id="conteudo" class="main-content">
      <section id="audio" class="content-section audio-guide" aria-labelledby="audio-titulo">
        <h2 id="audio-titulo">Ouvir instruções</h2>
        <p>Se preferir, clique para ouvir os passos deste guia em voz alta.</p>

        <div class="audio-buttons">
          <button type="button" class="audio-play" @click="handleSpeakInstructionsClick" :disabled="!speechSupported">
            Ouvir instruções
          </button>
          <button type="button" class="audio-stop" @click="handleStopInstructionsClick" :disabled="!isSpeaking">
            Parar áudio
          </button>
        </div>

        <p class="audio-status" role="status" aria-live="polite">
          <span v-if="!speechSupported">Seu navegador não suporta narração automática.</span>
          <span v-else-if="isSpeaking">Narração em andamento.</span>
          <span v-else>Narração pronta para iniciar.</span>
        </p>
      </section>

      <section id="inicio" class="content-section" aria-labelledby="inicio-facil">
        <h2 id="inicio-facil">Antes de começar</h2>
        <ul class="simple-list">
          <li>Este guia nunca solicita documentos, senhas ou códigos de acesso. O acesso aos serviços acontece nos canais oficiais.</li>
          <li>Use celular, tablet ou computador no seu tempo.</li>
          <li>Se precisar, peça ajuda de familiar, cuidador ou equipe da UBS.</li>
        </ul>
      </section>

      <section id="video" class="content-section video-section" aria-labelledby="video-titulo">
        <h2 id="video-titulo">Vídeo Explicativo</h2>
        <p id="video-descricao">
          O vídeo explica o objetivo deste site e mostra o caminho para acessar o portal de saúde.
        </p>
        <video controls preload="metadata" aria-describedby="video-descricao">
          <source :src="videoSrc" type="video/mp4" />
          <track kind="captions" srclang="pt-BR" :src="captionsSrc" label="Português" default />
          Seu navegador não conseguiu abrir o vídeo.
        </video>
        <p class="video-help">Se o vídeo não aparecer, use o resumo em tópicos desta página.</p>
      </section>

      <section id="passos" class="content-section" aria-labelledby="passos-titulo">
        <h2 id="passos-titulo">Passo a passo em tópicos</h2>
        <div class="topics-grid">
          <GuideTopic
            v-for="topic in topics"
            :key="topic.title"
            :title="topic.title"
            :description="topic.description"
            :steps="topic.steps"
            :hint="topic.hint"
          />
        </div>
      </section>

      <section id="acesso-rapido" class="content-section callout quick-access-section" aria-labelledby="acesso-destaque">
        <h2 id="acesso-destaque">Acesso rápido ao portal</h2>
        <p>Quando estiver pronto(a), use um dos botões abaixo para abrir o portal oficial da saúde.</p>
        <div class="quick-actions">
          <a
            class="action-button primary"
            :href="healthPortalUrl2"
            target="_blank"
            rel="noopener noreferrer"
            @click="trackPortalClick('gercon', 'acesso-rapido')"
          >
            Acessar Gercon
          </a>
          <a
            class="action-button secondary"
            :href="healthPortalUrl"
            target="_blank"
            rel="noopener noreferrer"
            @click="trackPortalClick('portal-saude', 'acesso-rapido')"
          >
            Acessar Portal da Saúde
          </a>
          <a
            class="action-button whatsapp"
            :href="ombudsmanWhatsAppUrl"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Falar com a Ouvidoria do SUS Pelotas pelo WhatsApp"
            @click="trackOmbudsmanClick('acesso-rapido')"
          >
            <img class="button-icon" :src="whatsAppLogoSrc" alt="" aria-hidden="true" />
            Ouvidoria SUS WhatsApp
          </a>
        </div>
      </section>

      <div class="resource-grid">
        <section id="quando-procurar" class="content-section support resource-section" aria-labelledby="quando-procurar-titulo">
          <p class="resource-kicker">Orientação de atendimento</p>
          <h2 id="quando-procurar-titulo">Não sabe onde buscar atendimento?</h2>
          <p>
            Entenda quando procurar uma UBS, uma UPA ou o Pronto Socorro. A página explica os tipos de
            atendimento, exemplos de situações e quando acionar o SAMU 192.
          </p>
          <RouterLink class="support-link" to="/quando-procurar" @click="trackCareGuideClick">
            Ver UBS, UPA ou Pronto Socorro
          </RouterLink>
        </section>

        <section id="suporte" class="content-section support resource-section" aria-labelledby="ajuda-titulo">
          <p class="resource-kicker">Unidades próximas</p>
          <h2 id="ajuda-titulo">Precisa de ajuda presencial?</h2>
          <p>
            Consulte a lista completa de UBSs com endereço, telefone e horário de funcionamento. A página
            abaixo usa os dados do documento oficial enviado.
          </p>
          <RouterLink class="support-link" to="/ajuda-presencial" @click="trackHelpPageClick">
            Abrir Ajuda Presencial
          </RouterLink>
        </section>
      </div>
    </main>
  </div>
</template>
