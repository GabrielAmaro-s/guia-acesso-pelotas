<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { useRoute } from "vue-router";
import { chatbotTopics } from "../data/chatbotTopics";
import { streamGuideReply } from "../services/guideConversation";
import { containsPersonalData } from "../services/chatSafety";
import { useSpeech } from "../composables/useSpeech";

const MAX_CHARS = 500;
const route = useRoute();
const isOpen = ref(false);
const panel = ref(null);
const launcher = ref(null);
const log = ref(null);
const input = ref(null);
const draft = ref("");
const messages = ref([]); // só em memória: some ao recarregar a página
const streaming = ref(false);
const announcement = ref("");
const { supported: speechSupported, speakingId, toggle: toggleSpeech, stop: stopAudio } = useSpeech({ stopOnUnmount: false });
let controller = null;
let previousBodyOverflow = "";
let nextId = 1;

const hasPersonalData = computed(() => containsPersonalData(draft.value));
const canSend = computed(() => draft.value.trim().length > 0 && !streaming.value && !hasPersonalData.value);
const nearLimit = computed(() => draft.value.length > MAX_CHARS - 100);
const topicsById = Object.fromEntries(chatbotTopics.map((t) => [t.id, t]));

// Outras partes do site podem abrir o chat já com uma pergunta (ex.: campo da home).
async function onAskFromPage(event) {
  await openChat();
  const text = event.detail?.text?.trim();
  if (!text) return;
  // Com dado pessoal, deixa no campo para o aviso aparecer em vez de enviar.
  if (containsPersonalData(text) || streaming.value) { draft.value = text; return; }
  send(text);
}

onMounted(() => {
  window.addEventListener("guia:perguntar", onAskFromPage);
});
onBeforeUnmount(() => {
  window.removeEventListener("guia:perguntar", onAskFromPage);
  stopStreaming();
  stopAudio();
  if (isOpen.value) document.body.style.overflow = previousBodyOverflow;
});
// Ao navegar por um botão de ação, fecha o painel mas mantém a conversa.
watch(() => route.fullPath, closeChat);

async function openChat() {
  if (isOpen.value) return;
  previousBodyOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  isOpen.value = true;
  await nextTick();
  scrollToBottom(true);
  input.value?.focus();
}

async function closeChat() {
  if (!isOpen.value) return;
  stopStreaming();
  stopAudio();
  document.body.style.overflow = previousBodyOverflow;
  isOpen.value = false;
  await nextTick();
  launcher.value?.focus();
}

function newConversation() {
  stopStreaming();
  stopAudio();
  messages.value = [];
  announcement.value = "Nova conversa iniciada.";
  input.value?.focus();
}

function actionsFor(message) {
  const seen = new Set();
  return (message.actions || [])
    .flatMap((id) => [topicsById[id]?.action, topicsById[id]?.secondaryAction])
    .filter((a) => a && !seen.has(a.label) && seen.add(a.label))
    .slice(0, 3);
}

function isNearBottom() {
  const el = log.value;
  return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 80;
}

function scrollToBottom(force = false) {
  const el = log.value;
  if (el && (force || isNearBottom())) el.scrollTop = el.scrollHeight;
}

function offlineTopicAnswer(question) {
  const topic = chatbotTopics.find((t) => t.question === question);
  if (!topic) return null;
  return `${topic.answer}\n\n${topic.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}`;
}

async function send(text = draft.value) {
  const question = text.trim().slice(0, MAX_CHARS);
  if (!question || streaming.value || containsPersonalData(question)) return;
  stopAudio();
  draft.value = "";
  messages.value.push({ id: nextId++, role: "user", text: question });
  const reply = { id: nextId++, role: "assistant", text: "", actions: [], status: "streaming", safety: "", local: false };
  messages.value.push(reply);
  const message = messages.value.at(-1); // versão reativa
  streaming.value = true;
  announcement.value = "Assistente digitando.";
  await nextTick();
  scrollToBottom(true);

  controller = new AbortController();
  const current = controller;
  try {
    await streamGuideReply(messages.value.slice(0, -1), {
      signal: current.signal,
      onEvent(event, data) {
        if (event === "safety") message.safety = data.text;
        if (event === "delta") message.text += data.text;
        if (event === "replace") {
          // Sem IA: mostra a orientação revisada da pergunta pronta, se houver.
          message.text = offlineTopicAnswer(question) || data.text;
          message.actions = data.actions || [];
          message.local = true;
        }
        if (event === "done") {
          if (typeof data.text === "string") message.text = data.text;
          if (data.actions) message.actions = data.actions;
          message.truncated = Boolean(data.truncated);
        }
        nextTick(() => scrollToBottom());
      }
    });
    if (!message.text) throw new Error("empty_reply");
  } catch (error) {
    if (current.signal.aborted) {
      message.truncated = true;
      if (!message.text) { message.text = "Resposta interrompida."; message.local = true; }
    } else {
      message.text = "Não consegui responder agora. Tente de novo em instantes ou use as perguntas prontas.";
      message.local = true;
      message.failed = true;
      message.retry = question;
    }
  } finally {
    if (controller === current) controller = null;
    message.status = "done";
    streaming.value = false;
    announcement.value = message.safety ? `${message.safety} ${message.text}` : `Resposta: ${message.text}`;
    await nextTick();
    scrollToBottom();
    if (isOpen.value) input.value?.focus();
  }
}

function retry(message) {
  const question = message.retry;
  // Remove a pergunta e a resposta que falharam e tenta de novo.
  messages.value = messages.value.filter((m) => m.id !== message.id && m.id !== message.id - 1);
  send(question);
}

function stopStreaming() {
  controller?.abort();
  controller = null;
}

function onKeydownInput(event) {
  if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); if (canSend.value) send(); }
}

function speak(message) {
  toggleSpeech(`chat-${message.id}`, [message.safety, message.text].filter(Boolean).join(" "));
}

function handleKeydown(event) {
  if (event.key === "Escape") { event.preventDefault(); closeChat(); return; }
  if (event.key !== "Tab") return;
  const elements = [...panel.value.querySelectorAll("button:not([disabled]), a[href], textarea:not([disabled])")];
  const first = elements[0];
  const last = elements[elements.length - 1];
  if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
  else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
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
        <div class="chatbot-header-actions">
          <button v-if="messages.length" class="chatbot-ghost" type="button" @click="newConversation">Nova conversa</button>
          <button class="chatbot-ghost" type="button" @click="closeChat" aria-label="Fechar ajuda">Fechar</button>
        </div>
      </header>

      <div ref="log" class="chatbot-log" role="log" aria-label="Conversa" :aria-busy="streaming">
        <div class="chat-msg chat-msg--assistant">
          <p class="chat-bubble">Olá! Pergunte do seu jeito. Por exemplo: qual o horário do posto do Fragata?</p>
        </div>
        <div v-if="!messages.length" class="chatbot-chips" aria-label="Perguntas prontas">
          <button v-for="topic in chatbotTopics" :key="topic.id" class="chatbot-chip" type="button"
            @click="send(topic.question)">{{ topic.question }}</button>
        </div>

        <div v-for="message in messages" :key="message.id" :class="['chat-msg', `chat-msg--${message.role}`]">
          <span class="chatbot-sr">{{ message.role === "user" ? "Você disse:" : "Assistente:" }}</span>
          <p v-if="message.safety" class="chat-safety" role="alert">{{ message.safety }}</p>
          <p v-if="message.text || message.status !== 'streaming'" class="chat-bubble">{{ message.text }}</p>
          <p v-else class="chat-bubble chat-typing" aria-hidden="true"><span></span><span></span><span></span></p>

          <template v-if="message.role === 'assistant' && message.status === 'done'">
            <p v-if="message.truncated" class="chatbot-caption">Resposta interrompida.</p>
            <div v-if="actionsFor(message).length" class="chat-actions">
              <template v-for="action in actionsFor(message)" :key="action.label">
                <RouterLink v-if="action.to" class="chatbot-action" :to="action.to">{{ action.label }}</RouterLink>
                <a v-else class="chatbot-action" :href="action.href" target="_blank" rel="noopener noreferrer">
                  {{ action.label }} <span class="chatbot-external">(abre outro site)</span>
                </a>
              </template>
            </div>
            <div class="chat-tools">
              <button v-if="message.failed" class="chatbot-link" type="button" @click="retry(message)">Tentar de novo</button>
              <button v-if="speechSupported && !message.failed" class="chatbot-link" type="button" @click="speak(message)">
                {{ speakingId === `chat-${message.id}` ? "Parar áudio" : "Ouvir resposta" }}
              </button>
              <span v-if="!message.local && !message.failed" class="chatbot-caption">Gerado por IA a partir do guia</span>
            </div>
          </template>
        </div>
      </div>

      <form class="chatbot-form" @submit.prevent="send()">
        <label for="chatbot-input" class="chatbot-sr">Escreva sua dúvida</label>
        <p v-if="hasPersonalData" id="chatbot-pii" class="chatbot-warning" role="alert">
          Parece que você digitou um número pessoal ou e-mail. Apague antes de enviar: o guia não precisa desses dados.
        </p>
        <div class="chatbot-input-row">
          <textarea id="chatbot-input" ref="input" v-model="draft" rows="2" :maxlength="MAX_CHARS"
            placeholder="Escreva sua dúvida..." :aria-describedby="hasPersonalData ? 'chatbot-pii chatbot-privacy' : 'chatbot-privacy'"
            @keydown="onKeydownInput"></textarea>
          <button v-if="streaming" class="chatbot-send" type="button" @click="stopStreaming">Parar</button>
          <button v-else class="chatbot-send" type="submit" :aria-disabled="!canSend">Enviar</button>
        </div>
        <p id="chatbot-privacy" class="chatbot-hint">
          <span v-if="nearLimit">{{ draft.length }} de {{ MAX_CHARS }} caracteres. </span>Não compartilhe documentos nem senhas. Emergência: <strong>192</strong>.
        </p>
      </form>
      <p class="chatbot-sr" role="status" aria-live="polite">{{ announcement }}</p>
    </section>
  </div>
</template>
