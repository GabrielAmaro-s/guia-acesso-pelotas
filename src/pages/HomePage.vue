<script setup>
// Home do guia (rota /). Organizada pelo que a pessoa veio fazer:
// cada tarefa tem um caminho só, com os passos e o botão oficial juntos.
import { computed, ref } from "vue";
import { useSpeech } from "../composables/useSpeech";
import {
  ChevronRight, ClipboardList, Compass, ExternalLink, MapPin, MessageCircle,
  Phone, Pill, PlayCircle, ShieldCheck, Volume2
} from "lucide-vue-next";
import { trackAnalyticsEvent } from "../services/analytics";
import { TASKS } from "../data/guideContent";

const bannerSrc = "/images/banner-pelotas.png";
const videoSrc = "/videos/guia-portal-ubs.mp4";
const captionsSrc = "/videos/guia-portal-ubs.vtt";

const taskIcons = { encaminhamento: ClipboardList, remedios: Pill, ubs: MapPin, "onde-ir": Compass, ouvidoria: MessageCircle };
const tasks = TASKS.map((task) => ({ ...task, icon: taskIcons[task.id] }));

const selectedId = ref(null);
const selected = computed(() => tasks.find((t) => t.id === selectedId.value) || null);
const question = ref("");
const panelHeading = ref(null);
const { supported: speechSupported, speakingId, toggle, stop: stopAudio } = useSpeech();


function choose(task) {
  stopAudio();
  selectedId.value = selectedId.value === task.id ? null : task.id;
  if (selectedId.value) trackAnalyticsEvent("task_open", { task: task.id, page: "home" });
  requestAnimationFrame(() => {
    const el = [...document.querySelectorAll(`[data-panel="${task.id}"] h3`)].find((h) => h.offsetParent);
    if (el) { el.focus({ preventScroll: true }); el.scrollIntoView({ block: "nearest", behavior: "smooth" }); }
  });
}

function taskText(task) {
  const body = task.steps ? task.steps.join(" ") : task.places.map((p) => `${p.name}: ${p.text}`).join(" ");
  return `${task.title}. ${task.intro} ${body} ${task.tip || ""}`;
}

function toggleAudio(task) {
  toggle(task.id, taskText(task));
}

function ask() {
  const text = question.value.trim();
  window.dispatchEvent(new CustomEvent("guia:perguntar", { detail: { text } }));
  question.value = "";
}

function trackAction(task) {
  if (task.action.track) trackAnalyticsEvent("portal_access_click", { portal_name: task.action.track, section: "tarefa", page: "home" });
}
</script>

<template>
  <main id="conteudo" class="acolhe">
    <div class="acolhe-layout">
      <section class="acolhe-start" aria-labelledby="acolhe-titulo">
        <img class="acolhe-photo acolhe-photo--mobile" :src="bannerSrc" alt="" />
        <h2 id="acolhe-titulo">Olá! Do que você precisa hoje?</h2>
        <p class="acolhe-lead">Este guia mostra, passo a passo, o caminho até os serviços de saúde de Pelotas. Vá no seu tempo.</p>
        <a class="acolhe-emergency" href="tel:192">
          <Phone :size="18" aria-hidden="true" />
          <span>Emergência? <strong>Ligue 192</strong></span>
        </a>

        <ul class="acolhe-tasks" role="list">
          <li v-for="task in tasks" :key="task.id">
            <button type="button" class="acolhe-task" :aria-expanded="selectedId === task.id"
              :aria-controls="`painel-${task.id}`" @click="choose(task)">
              <span class="acolhe-task-icon" aria-hidden="true"><component :is="task.icon" :size="24" /></span>
              <span class="acolhe-task-text">
                <span class="acolhe-task-title">{{ task.title }}</span>
                <span class="acolhe-task-hint">{{ task.hint }}</span>
              </span>
              <ChevronRight class="acolhe-task-chevron" :size="20" aria-hidden="true" />
            </button>

            <!-- No celular, o caminho abre logo abaixo da tarefa -->
            <div v-if="selectedId === task.id" class="acolhe-panel acolhe-panel--inline" :data-panel="task.id">
              <h3 tabindex="-1">{{ task.title }}</h3>
              <p>{{ task.intro }}</p>
              <ol v-if="task.steps" class="acolhe-steps">
                <li v-for="step in task.steps" :key="step">{{ step }}</li>
              </ol>
              <ul v-else class="acolhe-places">
                <li v-for="place in task.places" :key="place.name" :class="{ 'is-urgent': place.urgent }">
                  <strong>{{ place.name }}</strong> {{ place.text }}
                </li>
              </ul>
              <p v-if="task.tip" class="acolhe-tip">{{ task.tip }}</p>
              <div class="acolhe-actions">
                <RouterLink v-if="task.action.to" class="acolhe-primary" :to="task.action.to">{{ task.action.label }}</RouterLink>
                <a v-else class="acolhe-primary" :href="task.action.href" target="_blank" rel="noopener noreferrer" @click="trackAction(task)">
                  {{ task.action.label }} <ExternalLink :size="18" aria-hidden="true" /><span class="chatbot-sr">(abre o site oficial)</span>
                </a>
                <button v-if="speechSupported" type="button" class="acolhe-secondary" :aria-pressed="speakingId === task.id" @click="toggleAudio(task)">
                  <Volume2 :size="18" aria-hidden="true" /> {{ speakingId === task.id ? "Parar" : "Ouvir" }}
                </button>
              </div>
            </div>
          </li>
        </ul>

        <form class="acolhe-ask" @submit.prevent="ask">
          <label for="acolhe-pergunta">Não encontrou? Escreva do seu jeito.</label>
          <div class="acolhe-ask-row">
            <input id="acolhe-pergunta" v-model="question" type="text" maxlength="500" autocomplete="off"
              placeholder="Ex.: que horas abre o posto do Fragata?" />
            <button type="submit" class="acolhe-primary">Perguntar</button>
          </div>
        </form>

        <p class="acolhe-trust">
          <ShieldCheck :size="20" aria-hidden="true" />
          <span>Este guia não pede documentos nem senhas. Os botões levam sempre aos sites oficiais.</span>
        </p>
      </section>

      <!-- No computador, a foto de Pelotas dá lugar ao caminho escolhido -->
      <aside class="acolhe-side" aria-live="polite">
        <img v-if="!selected" class="acolhe-photo" :src="bannerSrc" alt="Prédio histórico no centro de Pelotas" />
        <template v-for="task in tasks" :key="task.id">
          <div v-if="selected && selected.id === task.id" :id="`painel-${task.id}`" class="acolhe-panel" :data-panel="task.id">
            <span class="acolhe-panel-icon" aria-hidden="true"><component :is="task.icon" :size="28" /></span>
            <h3 tabindex="-1">{{ task.title }}</h3>
            <p>{{ task.intro }}</p>
            <ol v-if="task.steps" class="acolhe-steps">
              <li v-for="step in task.steps" :key="step">{{ step }}</li>
            </ol>
            <ul v-else class="acolhe-places">
              <li v-for="place in task.places" :key="place.name" :class="{ 'is-urgent': place.urgent }">
                <strong>{{ place.name }}</strong> {{ place.text }}
              </li>
            </ul>
            <p v-if="task.tip" class="acolhe-tip">{{ task.tip }}</p>
            <div class="acolhe-actions">
              <RouterLink v-if="task.action.to" class="acolhe-primary" :to="task.action.to">{{ task.action.label }}</RouterLink>
              <a v-else class="acolhe-primary" :href="task.action.href" target="_blank" rel="noopener noreferrer" @click="trackAction(task)">
                {{ task.action.label }} <ExternalLink :size="18" aria-hidden="true" /><span class="chatbot-sr">(abre o site oficial)</span>
              </a>
              <button v-if="speechSupported" type="button" class="acolhe-secondary" :aria-pressed="speakingId === task.id" @click="toggleAudio(task)">
                <Volume2 :size="18" aria-hidden="true" /> {{ speakingId === task.id ? "Parar" : "Ouvir" }}
              </button>
            </div>
            <details v-if="task.video" class="acolhe-video">
              <summary><PlayCircle :size="20" aria-hidden="true" /> Ver como fazer (vídeo de 36 segundos)</summary>
              <video controls preload="none">
                <source :src="videoSrc" type="video/mp4" />
                <track kind="captions" srclang="pt-BR" :src="captionsSrc" label="Português" default />
              </video>
            </details>
          </div>
        </template>
      </aside>
    </div>
  </main>
</template>

<style>

.acolhe-layout { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr); gap: 3rem; align-items: start; }

.acolhe-start h2 { font-size: clamp(1.9rem, 3.4vw, 2.6rem); line-height: 1.15; color: var(--ac-ink); letter-spacing: -0.01em; }
.acolhe-lead { margin-top: 0.75rem; font-size: 1.1em; line-height: 1.6; color: var(--ac-muted); max-width: 34ch; }

.acolhe-emergency {
  display: inline-flex; align-items: center; gap: 0.5rem; margin-top: 1.25rem;
  min-height: 44px; padding: 0.45rem 1rem; border-radius: 999px;
  background: var(--ac-urgent-soft); color: var(--ac-urgent); text-decoration: none;
  transition: background-color var(--ac-dur) ease;
}
.acolhe-emergency:hover { background: var(--ac-urgent-hover); }

/* Tarefas: uma coluna, como uma lista de caminhos */
.acolhe-tasks { list-style: none; margin: 2rem 0 0; padding: 0; display: flex; flex-direction: column; gap: 0.75rem; }
.acolhe-task {
  width: 100%; display: flex; align-items: center; gap: 1rem; padding: 1rem 1.1rem;
  border: 1px solid var(--ac-line); border-radius: var(--ac-radius); background: var(--ac-paper);
  color: var(--ac-ink); font: inherit; text-align: left; cursor: pointer;
  transition: background-color var(--ac-dur) ease, border-color var(--ac-dur) ease;
}
.acolhe-task:hover { background: var(--ac-ochre-soft); border-color: var(--ac-ochre-line); }
.acolhe-task[aria-expanded="true"] { background: var(--ac-ochre-soft); border-color: var(--ac-ochre); box-shadow: inset 4px 0 0 var(--ac-ochre); }
.acolhe-task-icon { flex: none; display: grid; place-items: center; width: 48px; height: 48px; border-radius: 14px; background: var(--ac-green-soft); color: var(--ac-green); }
.acolhe-task-text { flex: 1; display: flex; flex-direction: column; gap: 0.15rem; }
.acolhe-task-title { font-family: "Manrope", sans-serif; font-weight: 700; font-size: 1.05em; }
.acolhe-task-hint { color: var(--ac-muted); font-size: 0.92em; }
.acolhe-task-chevron { flex: none; color: var(--ac-muted); transition: transform var(--ac-dur) ease; }
.acolhe-task[aria-expanded="true"] .acolhe-task-chevron { transform: rotate(90deg); color: var(--ac-ochre); }

/* Caminho escolhido */
.acolhe-side { position: sticky; top: 1.5rem; }
.acolhe-photo { display: block; width: 100%; aspect-ratio: 4 / 5; object-fit: cover; object-position: 60% center; border-radius: 28px; }
.acolhe-photo--mobile { display: none; }
.acolhe-panel {
  padding: 2rem; border-radius: 28px; background: var(--ac-paper); border: 1px solid var(--ac-line);
  animation: acolhe-in var(--ac-dur) ease-out;
}
.acolhe-panel-icon { display: grid; place-items: center; width: 56px; height: 56px; border-radius: 16px; background: var(--ac-green-soft); color: var(--ac-green); margin-bottom: 1rem; }
.acolhe-panel h3 { font-size: 1.5em; color: var(--ac-ink); outline: none; }
.acolhe-panel > p { margin-top: 0.5rem; color: var(--ac-muted); line-height: 1.6; }
.acolhe-steps { counter-reset: passo; list-style: none; margin: 1.25rem 0 0; padding: 0; display: flex; flex-direction: column; gap: 0.85rem; }
.acolhe-steps li { counter-increment: passo; display: grid; grid-template-columns: 2rem 1fr; gap: 0.75rem; align-items: start; line-height: 1.55; }
.acolhe-steps li::before {
  content: counter(passo); display: grid; place-items: center; width: 2rem; height: 2rem; border-radius: 50%;
  background: var(--ac-green); color: var(--ac-on-color); font-weight: 700; font-size: 0.9em;
}
.acolhe-places { list-style: none; margin: 1rem 0 0; padding: 0; display: flex; flex-direction: column; gap: 0.6rem; }
.acolhe-places li { padding: 0.75rem 1rem; border-radius: 12px; background: var(--ac-green-soft); line-height: 1.5; }
.acolhe-places li strong { display: block; }
.acolhe-places li.is-urgent { background: var(--ac-urgent-soft); color: var(--ac-urgent); }
.acolhe-tip { margin-top: 1.25rem; padding: 0.75rem 1rem; border-radius: 12px; background: var(--ac-ochre-soft); line-height: 1.5; }
.acolhe-actions { display: flex; flex-wrap: wrap; gap: 0.6rem; margin-top: 1.5rem; }
.acolhe-video { margin-top: 1.25rem; }
.acolhe-video summary { display: inline-flex; align-items: center; gap: 0.4rem; min-height: 44px; color: var(--ac-blue); cursor: pointer; }
.acolhe-video video { width: 100%; margin-top: 0.5rem; border-radius: 14px; }

/* Pergunta livre: abre o chat já com a pergunta */
.acolhe-ask { margin-top: 2rem; }
.acolhe-ask label { font-family: "Manrope", sans-serif; font-weight: 700; }
.acolhe-ask-row { display: flex; gap: 0.5rem; margin-top: 0.5rem; }
.acolhe-ask input {
  flex: 1; min-width: 0; min-height: 48px; padding: 0 1rem; border: 1px solid var(--ac-field); border-radius: 12px;
  font: inherit; color: var(--ac-ink); background: var(--ac-paper);
}
.acolhe-ask input:focus { outline: none; border-color: var(--ac-blue); box-shadow: inset 0 0 0 1px var(--ac-blue); }
.acolhe-trust { display: flex; gap: 0.6rem; align-items: flex-start; margin-top: 2rem; color: var(--ac-muted); font-size: 0.92em; line-height: 1.5; }
.acolhe-trust svg { flex: none; color: var(--ac-green); margin-top: 0.1rem; }


.acolhe-panel--inline { display: none; }

@media (max-width: 900px) {
  .acolhe-layout { grid-template-columns: 1fr; gap: 0; }
  .acolhe-side { display: none; }
  .acolhe-panel--inline { display: block; margin-top: 0.5rem; padding: 1.25rem; border-radius: 20px; }
  .acolhe-photo--mobile { display: block; width: 100%; height: 140px; aspect-ratio: auto; border-radius: 20px; margin-bottom: 1.25rem; object-position: 60% 35%; }
  .acolhe-ask-row { flex-direction: column; }
}

@media (prefers-reduced-motion: reduce) {
  .acolhe-panel { animation: none; }
  .acolhe-task-chevron { transition: none; }
}

</style>
