<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { chatbotTopics } from "../data/chatbotTopics";

const route = useRoute();
const isOpen = ref(false);
const selectedTopic = ref(null);
const panel = ref(null);
const launcher = ref(null);
const answerHeading = ref(null);
const speechSupported = ref(false);
const isSpeaking = ref(false);
const speechError = ref("");
const actions = computed(() => selectedTopic.value
  ? [selectedTopic.value.action, selectedTopic.value.secondaryAction].filter(Boolean)
  : []);
let activeUtterance = null;
let previousBodyOverflow = "";

onMounted(() => {
  speechSupported.value = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;
});
onBeforeUnmount(() => {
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
  document.body.style.overflow = previousBodyOverflow;
  isOpen.value = false;
  selectedTopic.value = null;
  await nextTick();
  launcher.value?.focus();
}

async function selectTopic(topic) {
  stopAudio();
  speechError.value = "";
  selectedTopic.value = topic;
  await nextTick();
  answerHeading.value?.focus();
  answerHeading.value?.scrollIntoView({ block: "nearest" });
}

async function showQuestions() {
  stopAudio();
  selectedTopic.value = null;
  speechError.value = "";
  await nextTick();
  panel.value?.querySelector(".chatbot-question")?.focus();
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
    topic.question, topic.answer, ...topic.steps,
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
          <p>{{ selectedTopic.answer }}</p>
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
      <p class="chatbot-caption chatbot-footer">Orientações prontas do guia. Consultas e atendimentos acontecem nos canais oficiais.</p>
    </section>
  </div>
</template>
