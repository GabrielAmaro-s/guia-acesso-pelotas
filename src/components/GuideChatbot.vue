<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { chatbotTopics } from "../data/chatbotTopics";
import { requestGuideExplanation } from "../services/guideChat";

const route = useRoute();
const isOpen = ref(false);
const selectedTopic = ref(null);
const panel = ref(null);
const launcher = ref(null);
const answerHeading = ref(null);
const speechSupported = ref(false);
const isSpeaking = ref(false);
const speechError = ref("");
const aiAnswer = ref("");
const aiNotice = ref("");
const aiLoading = ref(false);
const aiButton = ref(null);
const answerText = computed(() => aiAnswer.value || selectedTopic.value?.answer || "");
const actions = computed(() => selectedTopic.value
  ? [selectedTopic.value.action, selectedTopic.value.secondaryAction].filter(Boolean)
  : []);
let activeUtterance = null;
let previousBodyOverflow = "";
let aiController = null;

onMounted(() => {
  speechSupported.value = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
});
onBeforeUnmount(() => {
  resetExplanation();
  stopAudio();
  if (isOpen.value) document.body.style.overflow = previousBodyOverflow;
});
watch(() => route.fullPath, closeChat);

async function openChat() {
  if (isOpen.value) return;
  previousBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  isOpen.value = true;
  await nextTick();
  panel.value?.querySelector("button")?.focus();
}

async function closeChat() {
  if (!isOpen.value) return;
  stopAudio();
  resetExplanation();
  document.body.style.overflow = previousBodyOverflow;
  isOpen.value = false;
  selectedTopic.value = null;
  await nextTick();
  launcher.value?.focus();
}

async function selectTopic(topic) {
  stopAudio();
  resetExplanation();
  speechError.value = "";
  selectedTopic.value = topic;
  await nextTick();
  answerHeading.value?.focus();
  answerHeading.value?.scrollIntoView({ block: "nearest" });
}

async function showQuestions() {
  stopAudio();
  resetExplanation();
  selectedTopic.value = null;
  speechError.value = "";
  await nextTick();
  panel.value?.querySelector(".chatbot-question")?.focus();
}

function resetExplanation() {
  aiController?.abort();
  aiController = null;
  aiAnswer.value = "";
  aiNotice.value = "";
  aiLoading.value = false;
}

async function explainWithAi() {
  if (!selectedTopic.value || aiLoading.value) return;
  stopAudio();
  aiNotice.value = "";
  aiLoading.value = true;
  const controller = new AbortController();
  aiController = controller;
  const timeout = setTimeout(() => controller.abort(), 23000);
  try {
    const result = await requestGuideExplanation(selectedTopic.value.id, controller.signal);
    if (aiController !== controller) return;
    if (result.source === "ai") { stopAudio(); aiAnswer.value = result.answer; }
    else aiNotice.value = "A IA não está disponível agora. As orientações do guia continuam abaixo.";
  } catch {
    if (aiController === controller) aiNotice.value = "Não foi possível gerar outra explicação agora. Continue pelas orientações do guia.";
  } finally {
    clearTimeout(timeout);
    if (aiController === controller) {
      aiLoading.value = false;
      aiController = null;
      await nextTick();
      if (isOpen.value && selectedTopic.value) aiButton.value?.focus();
    }
  }
}

function showOriginalAnswer() {
  stopAudio();
  resetExplanation();
}

function stopAudio() {
  if (activeUtterance) {
    // Ignore callbacks from a cancelled utterance when a new one starts.
    activeUtterance.onend = null;
    activeUtterance.onerror = null;
    window.speechSynthesis.cancel();
    activeUtterance = null;
  }
  isSpeaking.value = false;
}

function speakAnswer() {
  if (!speechSupported.value || !selectedTopic.value) return;
  stopAudio();
  speechError.value = "";
  const topic = selectedTopic.value;
  const utterance = new SpeechSynthesisUtterance([
    topic.question, answerText.value, ...topic.steps,
    "Este guia nunca solicita documentos ou dados pessoais."
  ].join(" "));
  utterance.lang = "pt-BR";
  utterance.rate = 0.9;
  utterance.onend = () => { isSpeaking.value = false; activeUtterance = null; };
  utterance.onerror = () => {
    isSpeaking.value = false;
    activeUtterance = null;
    speechError.value = "Não foi possível ouvir agora. Você pode ler a resposta acima.";
  };
  activeUtterance = utterance;
  isSpeaking.value = true;
  window.speechSynthesis.speak(utterance);
}

function handleKeydown(event) {
  if (event.key === "Escape") { event.preventDefault(); closeChat(); return; }
  if (event.key !== "Tab") return;
  const elements = [...panel.value.querySelectorAll("button:not([disabled]), a[href]")];
  const first = elements[0];
  const last = elements[elements.length - 1];
  if (event.shiftKey && (document.activeElement === first || document.activeElement === answerHeading.value)) {
    event.preventDefault(); last?.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault(); first?.focus();
  }
}
</script>

<template>
  <button ref="launcher" class="chatbot-launcher" type="button"
    aria-haspopup="dialog" :aria-expanded="isOpen" aria-controls="guia-chatbot" @click="openChat">
    Precisa de ajuda?
  </button>

  <div v-if="isOpen" class="chatbot-backdrop" @click.self="closeChat">
    <section id="guia-chatbot" ref="panel" class="chatbot-panel" role="dialog" aria-modal="true"
      aria-labelledby="chatbot-title" aria-describedby="chatbot-privacy" @keydown="handleKeydown">
      <header class="chatbot-header">
        <h2 id="chatbot-title">Ajuda com o guia</h2>
        <button class="chatbot-control" type="button" @click="closeChat" aria-label="Fechar ajuda">Fechar</button>
      </header>
      <p id="chatbot-privacy" class="chatbot-notice">
        Somos uma ponte para os canais oficiais. Nunca solicitamos documentos ou dados pessoais.
      </p>
      <div class="chatbot-content">
        <template v-if="!selectedTopic">
          <p>Olá! Escolha sua dúvida para ver o próximo passo.</p>
          <div class="chatbot-questions">
            <button v-for="topic in chatbotTopics" :key="topic.id" class="chatbot-question"
              type="button" @click="selectTopic(topic)">{{ topic.question }}</button>
          </div>
        </template>
        <template v-else>
          <h3 ref="answerHeading" tabindex="-1">{{ selectedTopic.question }}</h3>
          <div class="chatbot-ai-tools">
            <button v-if="!aiAnswer" ref="aiButton" class="chatbot-control" type="button" :disabled="aiLoading" @click="explainWithAi">
              {{ aiLoading ? "Preparando explicação..." : "Explicar de outro jeito com IA" }}
            </button>
            <button v-else ref="aiButton" class="chatbot-control" type="button" @click="showOriginalAnswer">Ver orientação original</button>
            <p class="chatbot-caption" role="status" aria-live="polite">
              {{ aiLoading ? "Aguarde. Você já pode usar as orientações abaixo." : aiNotice || (aiAnswer ? "Explicação com IA baseada no guia. Confira os passos e canais oficiais abaixo." : "A IA recebe apenas o conteúdo do guia sobre a opção escolhida.") }}
            </p>
          </div>
          <p>{{ answerText }}</p>
          <ol><li v-for="step in selectedTopic.steps" :key="step">{{ step }}</li></ol>
          <div class="chatbot-actions">
            <template v-for="action in actions" :key="action.label">
              <RouterLink v-if="action.to" class="chatbot-action" :to="action.to">{{ action.label }}</RouterLink>
              <a v-else class="chatbot-action" :href="action.href" target="_blank" rel="noopener noreferrer">
                {{ action.label }} <span class="chatbot-external">(abre outro site)</span>
              </a>
            </template>
          </div>
          <div v-if="speechSupported" class="chatbot-audio">
            <button class="chatbot-control" type="button" @click="isSpeaking ? stopAudio() : speakAnswer()">
              {{ isSpeaking ? "Parar áudio" : "Ouvir resposta" }}
            </button>
          </div>
          <p v-else class="chatbot-caption">A leitura em voz alta não está disponível neste navegador.</p>
          <p role="status" class="chatbot-caption">{{ speechError || (isSpeaking ? "Lendo resposta em voz alta." : "") }}</p>
          <button class="chatbot-control chatbot-back" type="button" @click="showQuestions">Ver outras perguntas</button>
        </template>
      </div>
      <p class="chatbot-caption chatbot-footer">As orientações do guia estão sempre disponíveis. Consultas e atendimentos acontecem nos canais oficiais.</p>
    </section>
  </div>
</template>
