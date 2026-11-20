<script setup>
import { computed } from "vue";
import { useSpeech } from "../composables/useSpeech";
import { Clock, HeartPulse, House, Phone, Volume2 } from "lucide-vue-next";
import { CARE_NARRATION, CARE_PLACES, MANCHESTER } from "../data/guideContent";

// Ícone por lugar: a cor nunca é o único sinal (o PS também muda de ícone e de texto).
const placeIcons = { UBS: House, UPA: Clock, PS: HeartPulse };


const { supported: speechSupported, speakingId, toggle } = useSpeech();
const isSpeaking = computed(() => speakingId.value === "quando-procurar");

const carePlaces = CARE_PLACES;
const manchesterItems = MANCHESTER;
const narrationText = CARE_NARRATION;

function toggleNarration() {
  toggle("quando-procurar", narrationText);
}
</script>

<template>
  <main id="conteudo" class="acolhe care">
    <header class="care-intro">
      <h2>Para onde ir?</h2>
      <p class="care-lead">Cada lugar cuida de um tipo de situação. Na dúvida, se não houver risco imediato, comece pela UBS.</p>
      <button v-if="speechSupported" type="button" class="acolhe-secondary" :aria-pressed="isSpeaking"
        @click="toggleNarration">
        <Volume2 :size="18" aria-hidden="true" /> {{ isSpeaking ? "Parar áudio" : "Ouvir esta página" }}
      </button>
    </header>

    <!-- O único bloco que deve chamar atenção: risco de vida -->
    <section class="care-emergency" aria-labelledby="care-emergencia">
      <div>
        <h3 id="care-emergencia">Risco de vida? Ligue 192 agora</h3>
        <p>Dor forte no peito, suspeita de AVC (derrame), falta de ar grave, sangramento que não para ou acidente grave.</p>
      </div>
      <a class="care-call" href="tel:192"><Phone :size="20" aria-hidden="true" /> Ligar para o SAMU (192)</a>
    </section>

    <section class="care-places" aria-label="Onde procurar atendimento">
      <article v-for="place in carePlaces" :key="place.title" class="care-place" :class="{ 'is-urgent': place.urgent }">
        <div class="care-place-head">
          <span class="care-place-icon" aria-hidden="true"><component :is="placeIcons[place.title]" :size="26" /></span>
          <div>
            <h3>{{ place.subtitle }}</h3>
            <p class="care-place-badge">{{ place.badge }}</p>
          </div>
        </div>
        <p class="care-place-desc">{{ place.description }}</p>
        <details v-for="section in place.sections" :key="section.title" class="care-place-more">
          <summary>{{ section.title }}</summary>
          <ul>
            <li v-for="item in section.items" :key="item">{{ item }}</li>
          </ul>
        </details>
        <p class="care-place-note">{{ place.note }}</p>
      </article>
    </section>

    <section class="care-triage" aria-labelledby="care-triagem">
      <h3 id="care-triagem">No Pronto Socorro, quem está mais grave é atendido primeiro</h3>
      <p>A ordem não é a de chegada. Uma equipe avalia cada pessoa e dá uma cor (Protocolo de Manchester):</p>
      <ul class="care-colors">
        <li v-for="item in manchesterItems" :key="item.color">
          <span class="care-color-dot" :data-color="item.color" aria-hidden="true"></span>
          <span><strong>{{ item.color }}: {{ item.title }}.</strong> {{ item.description }}</span>
        </li>
      </ul>
    </section>
  </main>
</template>

<style>
.care-intro h2 { font-size: clamp(1.9rem, 3.4vw, 2.6rem); line-height: 1.15; color: var(--ac-ink); }
.care-lead { margin-top: 0.75rem; max-width: 52ch; font-size: 1.1em; line-height: 1.6; color: var(--ac-muted); }
.care-intro .acolhe-secondary { margin-top: 1.25rem; }

.care-emergency {
  display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 1rem 2rem;
  margin-top: 2rem; padding: 1.5rem 1.75rem; border-radius: 24px;
  background: var(--ac-urgent-soft); color: var(--ac-urgent);
}
.care-emergency h3 { font-size: 1.35em; color: var(--ac-urgent); }
.care-emergency p { margin-top: 0.4rem; max-width: 60ch; line-height: 1.55; }
.care-call {
  display: inline-flex; align-items: center; gap: 0.5rem; min-height: 52px; padding: 0 1.4rem; border-radius: 14px;
  background: var(--ac-urgent); color: var(--ac-on-color); font-weight: 700; text-decoration: none;
  transition: background-color var(--ac-dur) ease;
}
.care-call:hover { background: var(--ac-urgent-strong); }

.care-places { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1.25rem; margin-top: 2rem; align-items: start; }
.care-place { display: flex; flex-direction: column; gap: 0.75rem; padding: 1.5rem; border-radius: 24px; background: var(--ac-paper); border: 1px solid var(--ac-line); }
.care-place > * { margin: 0; }
.care-place-head { display: flex; gap: 0.9rem; align-items: center; }
.care-place-icon { flex: none; display: grid; place-items: center; width: 52px; height: 52px; border-radius: 16px; background: var(--ac-green-soft); color: var(--ac-green); }
.care-place h3 { font-size: 1.2em; color: var(--ac-ink); }
.care-place-badge { margin: 0.15rem 0 0; color: var(--ac-muted); font-size: 0.92em; }
.care-place-desc { line-height: 1.6; }
.care-place-more { border-top: 1px solid var(--ac-line); padding-top: 0.75rem; }
.care-place-more summary { min-height: 44px; display: flex; align-items: center; color: var(--ac-blue); font-weight: 600; cursor: pointer; }
.care-place-more ul { margin: 0.25rem 0 0; padding-left: 1.2rem; line-height: 1.55; }
.care-place-more li + li { margin-top: 0.4rem; }
.care-place-note { padding: 0.75rem 1rem; border-radius: 12px; background: var(--ac-ochre-soft); line-height: 1.5; }
.care-place.is-urgent { border-color: var(--ac-urgent-hover); }
.care-place.is-urgent .care-place-icon { background: var(--ac-urgent-soft); color: var(--ac-urgent); }
.care-place.is-urgent .care-place-note { background: var(--ac-urgent-soft); color: var(--ac-urgent); }

.care-triage { margin-top: 2rem; max-width: 760px; }
.care-triage h3 { font-size: 1.3em; color: var(--ac-ink); }
.care-triage > p { margin-top: 0.5rem; color: var(--ac-muted); line-height: 1.6; }
.care-colors { list-style: none; margin: 1rem 0 0; padding: 0; display: flex; flex-direction: column; gap: 0.6rem; }
.care-colors li { display: flex; gap: 0.75rem; align-items: baseline; line-height: 1.5; }
.care-color-dot { flex: none; width: 14px; height: 14px; border-radius: 50%; background: var(--mt-blue); transform: translateY(2px); }
.care-color-dot[data-color="Vermelha"] { background: var(--mt-red); }
.care-color-dot[data-color="Amarela"] { background: var(--mt-yellow); }
.care-color-dot[data-color="Verde ou Azul"] { background: linear-gradient(90deg, var(--mt-green) 50%, var(--mt-blue) 50%); }

@media (max-width: 980px) {
  .care-places { grid-template-columns: 1fr; }
}
@media (max-width: 700px) {
  .care-emergency { padding: 1.25rem; }
  .care-call { width: 100%; justify-content: center; }
}
</style>
