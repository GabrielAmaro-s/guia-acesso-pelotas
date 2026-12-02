<script setup>
import { computed, nextTick, onBeforeUnmount, ref } from "vue";
import { Baby, Ban, BookHeart, CalendarClock, CircleAlert, CircleCheck, CircleHelp, ClipboardCheck, Cpu, ExternalLink, HandHeart, HeartPulse, RefreshCw, RotateCcw, Send, ShieldCheck, Square, UserRound } from "lucide-vue-next";
import { CALENDAR_REVIEWED_AT, SOURCES, chunkById, vaccineById } from "../data/vaccineCalendar";
import { SESSION_TOKEN_BUDGET, streamVaccineReply } from "../services/vaccineConversation";
import { containsPersonalData } from "../services/chatSafety";

const MAX_CHARS = 500;
const STARTERS = [
  { text: "Meu bebê tem 4 meses, o que falta?", icon: Baby },
  { text: "Estou grávida de 22 semanas. Quais vacinas devo tomar?", icon: HeartPulse },
  { text: "Tenho 67 anos e tomei a da gripe este ano.", icon: UserRound },
  { text: "Para que serve a vacina da dengue?", icon: CircleHelp }
];
const STATUS_ICON = { pendente: CircleAlert, verificar: ClipboardCheck, periodica: RefreshCw, proxima: CalendarClock, fora_da_idade: Ban, em_dia: CircleCheck };
const STATUS_LABEL = { pendente: "Para colocar em dia", verificar: "Conferir na caderneta", periodica: "Todo ano ou periódica", proxima: "Vem por aí", fora_da_idade: "Passou da idade", em_dia: "Em dia" };
const ORIGIN_LABEL = { ia: "IA, JSON válido na 1ª tentativa", ia_corrigida: "IA, JSON corrigido após erro de validação", local: "Classificador local (sem IA)" };

const emptyProfile = () => ({ idade_meses: null, gestante: null, semanas_gestacao: null, em_dia_ate_meses: null, vacinas: {} });

const messages = ref([]);
const profile = ref(emptyProfile());
const plan = ref(null);
const lastClassification = ref(null);
const lastUsage = ref(null);
const lastContext = ref(null);
const lastMode = ref(null);
const sessionTokens = ref(0);
const draft = ref("");
const streaming = ref(false);
const log = ref(null);
const input = ref(null);
const announcement = ref("");
let controller = null;
let nextId = 1;

const hasPersonalData = computed(() => containsPersonalData(draft.value));
const overBudget = computed(() => sessionTokens.value >= SESSION_TOKEN_BUDGET);
const canSend = computed(() => draft.value.trim() && !streaming.value && !hasPersonalData.value && !overBudget.value);
const budgetPercent = computed(() => Math.min(100, Math.round((sessionTokens.value / SESSION_TOKEN_BUDGET) * 100)));

const profileLines = computed(() => {
  const p = profile.value;
  const lines = [];
  if (p.gestante) lines.push(["Gestação", p.semanas_gestacao ? `${p.semanas_gestacao} semanas` : "sim, semanas não informadas"]);
  if (p.idade_meses !== null) lines.push(["Idade", ageText(p.idade_meses)]);
  if (p.em_dia_ate_meses !== null) lines.push(["Em dia até", ageText(p.em_dia_ate_meses)]);
  const took = Object.entries(p.vacinas).filter(([, v]) => v.doses !== 0);
  const notTook = Object.entries(p.vacinas).filter(([, v]) => v.doses === 0);
  if (took.length) lines.push(["Já tomou", took.map(([id, v]) => `${vaccineById[id]?.name.split(" (")[0]}${v.doses ? ` (${v.doses} dose${v.doses > 1 ? "s" : ""})` : ""}${v.ultima_dose_ano ? ` em ${v.ultima_dose_ano}` : ""}`).join(", ")]);
  if (notTook.length) lines.push(["Não tomou", notTook.map(([id]) => vaccineById[id]?.name.split(" (")[0]).join(", ")]);
  return lines;
});

const planGroups = computed(() => {
  if (!plan.value) return [];
  const groups = {};
  for (const item of plan.value.items) (groups[item.status] ||= []).push(item);
  return Object.keys(STATUS_LABEL).filter((s) => groups[s]).map((s) => ({ status: s, label: STATUS_LABEL[s], items: groups[s] }));
});

function ageText(months) {
  if (months < 1) return "recém-nascido";
  if (months < 24) return `${months} ${months === 1 ? "mês" : "meses"}`;
  const y = Math.floor(months / 12);
  const m = months % 12;
  return m && y < 10 ? `${y} anos e ${m} ${m === 1 ? "mês" : "meses"}` : `${y} anos`;
}

function sourceFor(id) {
  const chunk = chunkById[id];
  return chunk ? { id, title: chunk.title, url: SOURCES[chunk.source].url, source: SOURCES[chunk.source].title } : null;
}

const tokens = (u) => (u ? u.prompt_tokens + u.completion_tokens : 0);

async function scrollToBottom() {
  await nextTick();
  if (log.value) log.value.scrollTop = log.value.scrollHeight;
}

async function send(text = draft.value) {
  text = text.trim();
  if (!text || streaming.value || containsPersonalData(text) || overBudget.value) return;
  draft.value = "";
  messages.value.push({ id: nextId++, role: "user", text });
  const reply = { id: nextId++, role: "assistant", text: "", status: "streaming", sources: [], actions: [], safety: "" };
  messages.value.push(reply);
  const live = messages.value.at(-1);
  streaming.value = true;
  controller = new AbortController();
  scrollToBottom();
  try {
    await streamVaccineReply({ messages: messages.value.slice(0, -1), perfil: profile.value }, {
      signal: controller.signal,
      onEvent(event, data) {
        if (event === "safety") live.safety = data.text;
        else if (event === "classificacao") lastClassification.value = data;
        else if (event === "perfil") profile.value = data.perfil;
        else if (event === "plano") plan.value = data.plano;
        else if (event === "contexto") lastContext.value = data;
        else if (event === "delta") { live.text += data.text; scrollToBottom(); }
        else if (event === "replace") { live.text = data.text; live.replaced = data.motivo || true; }
        else if (event === "done") {
          if (data.text) live.text = data.text;
          live.sources = (data.sources || []).map(sourceFor).filter(Boolean);
          live.actions = data.actions || [];
          live.mode = data.modo;
          live.fixed = data.fixa;
          live.truncated = data.truncated;
          lastUsage.value = data.usage;
          lastMode.value = { modo: data.modo, motivos: data.motivo_local || [], modelo: data.modelo, historico: data.historico, barrada: data.barrada };
          sessionTokens.value += tokens(data.usage?.total);
        }
      }
    });
    live.status = "done";
    if (!live.text) { live.text = "Não consegui responder agora. Tente de novo."; live.failed = true; }
    announcement.value = "Resposta recebida.";
  } catch (error) {
    if (error.name === "AbortError") { live.status = "done"; live.text ||= "Resposta interrompida."; }
    else {
      live.status = "done"; live.failed = true;
      live.text = error.message === "rate_limited" ? "Muitas mensagens seguidas. Espere um minuto e tente de novo." : "O orientador está indisponível agora. Tente de novo em instantes.";
    }
  } finally {
    streaming.value = false;
    controller = null;
    scrollToBottom();
    input.value?.focus();
  }
}

function stop() { controller?.abort(); }

function forget() {
  stop();
  messages.value = [];
  profile.value = emptyProfile();
  plan.value = null;
  lastClassification.value = null;
  lastUsage.value = null;
  lastContext.value = null;
  lastMode.value = null;
  sessionTokens.value = 0;
  announcement.value = "Conversa e dados apagados.";
  input.value?.focus();
}

function onKeydown(event) {
  if (event.key === "Enter" && !event.shiftKey) { event.preventDefault(); send(); }
}

onBeforeUnmount(stop);
</script>

<template>
  <main id="conteudo" class="acolhe vac">
    <header class="vac-hero">
      <div class="vac-hero-copy">
        <p class="vac-eyebrow"><HandHeart :size="18" aria-hidden="true" /> Orientador de vacinas</p>
        <h2>Vamos ver juntos se as vacinas estão em dia?</h2>
        <p class="vac-lead">Conte para quem são as vacinas, a idade (ou as semanas de gestação) e o que já foi tomado. Eu mostro o que falta, sem pressa e com base no calendário oficial do SUS.</p>
        <ol class="vac-steps" aria-label="Como funciona">
          <li><span>1</span> Conte a idade</li>
          <li><span>2</span> Diga o que já tomou</li>
          <li><span>3</span> Veja o que falta</li>
        </ol>
        <p class="vac-notice">
          <ShieldCheck :size="20" aria-hidden="true" />
          <span>Baseado no Calendário Nacional de Vacinação 2026 do Ministério da Saúde (conferido em {{ CALENDAR_REVIEWED_AT }}). É uma orientação: a sala de vacina da UBS confere a caderneta e aplica o que faltar.</span>
        </p>
      </div>
      <svg class="vac-hero-art" viewBox="0 0 220 180" aria-hidden="true">
        <circle cx="120" cy="92" r="80" fill="var(--vac-sun)" />
        <rect x="58" y="34" width="112" height="130" rx="14" fill="var(--g-surface)" stroke="var(--vac-ochre-line)" stroke-width="3" transform="rotate(-6 114 99)" />
        <rect x="58" y="34" width="22" height="130" rx="10" fill="var(--g-green)" opacity=".85" transform="rotate(-6 114 99)" />
        <g transform="rotate(-6 114 99)" stroke="var(--vac-ochre-line)" stroke-width="5" stroke-linecap="round">
          <line x1="94" y1="62" x2="152" y2="62" /><line x1="94" y1="82" x2="146" y2="82" /><line x1="94" y1="102" x2="152" y2="102" />
        </g>
        <g transform="rotate(-6 114 99)">
          <circle cx="98" cy="128" r="9" fill="var(--g-green)" /><path d="M94 128l3 3 6-6" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round" />
          <circle cx="126" cy="128" r="9" fill="var(--g-green)" /><path d="M122 128l3 3 6-6" stroke="#fff" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round" />
          <circle cx="154" cy="128" r="9" fill="none" stroke="var(--g-ochre)" stroke-width="2.5" stroke-dasharray="4 3" />
        </g>
        <path d="M176 40c-6-10-22-6-20 6 2 9 20 18 20 18s18-9 20-18c2-12-14-16-20-6z" fill="var(--vac-rose)" />
      </svg>
    </header>

    <div class="vac-grid">
      <section class="vac-chat" aria-label="Conversa com o orientador de vacinas">
        <div class="vac-chat-head">
          <span class="vac-avatar" aria-hidden="true"><BookHeart :size="22" /></span>
          <div>
            <p class="vac-chat-title">Orientador de vacinas</p>
            <p class="vac-chat-sub">Responde só com o calendário oficial</p>
          </div>
          <button v-if="messages.length" type="button" class="vac-link" @click="forget"><RotateCcw :size="15" aria-hidden="true" /> Recomeçar</button>
        </div>

        <div ref="log" class="vac-log" role="log" aria-label="Conversa" :aria-busy="streaming">
          <div class="vac-msg vac-msg--assistant">
            <p class="vac-bubble">Oi! Que bom ter você aqui. Para quem são as vacinas? Me diga a idade e, se souber, quais já foram tomadas. Se não lembrar, tudo bem: a gente vê junto o que conferir.</p>
          </div>
          <div v-if="!messages.length" class="vac-starters" aria-label="Exemplos para começar">
            <button v-for="s in STARTERS" :key="s.text" type="button" class="vac-chip" @click="send(s.text)">
              <component :is="s.icon" :size="18" aria-hidden="true" /> {{ s.text }}
            </button>
          </div>
          <div v-for="m in messages" :key="m.id" :class="['vac-msg', `vac-msg--${m.role}`]">
            <span class="vac-sr">{{ m.role === "user" ? "Você disse:" : "Orientador:" }}</span>
            <p v-if="m.safety" class="vac-safety" role="alert">{{ m.safety }}</p>
            <p v-if="m.text || m.status !== 'streaming'" class="vac-bubble">{{ m.text }}</p>
            <p v-else class="vac-bubble vac-typing" aria-hidden="true"><span></span><span></span><span></span></p>
            <template v-if="m.role === 'assistant' && m.status === 'done' && !m.failed">
              <div v-if="m.actions.length" class="vac-actions">
                <RouterLink v-for="a in m.actions" :key="a.to" class="acolhe-secondary vac-action" :to="a.to">{{ a.label }}</RouterLink>
              </div>
              <ul v-if="m.sources.length" class="vac-sources" aria-label="Fontes desta resposta">
                <li v-for="s in m.sources" :key="s.id">
                  <a :href="s.url" target="_blank" rel="noopener noreferrer" :title="s.source">
                    {{ s.title }} <ExternalLink :size="12" aria-hidden="true" /><span class="vac-sr">(abre o site do Ministério da Saúde)</span>
                  </a>
                </li>
              </ul>
              <p class="vac-caption">
                <template v-if="m.fixed">Resposta fixa, sem IA</template>
                <template v-else-if="m.replaced">Resposta da IA barrada pela checagem; mostrando o cálculo da base</template>
                <template v-else-if="m.mode === 'local'">Resposta montada direto da base (sem IA)</template>
                <template v-else>Escrito por IA a partir do calendário oficial</template>
                <template v-if="m.truncated"> · resposta cortada no limite de tokens</template>
              </p>
            </template>
          </div>
        </div>

        <form class="vac-form" @submit.prevent="send()">
          <label for="vac-input" class="vac-sr">Escreva sua pergunta sobre vacinas</label>
          <p v-if="hasPersonalData" class="vac-warning" role="alert">Não precisa escrever CPF, cartão SUS, telefone ou e-mail. Esses dados não são usados aqui.</p>
          <p v-if="overBudget" class="vac-warning" role="alert">Esta conversa chegou ao limite de uso. Clique em "Recomeçar" para iniciar outra.</p>
          <div class="vac-input-row">
            <textarea id="vac-input" ref="input" v-model="draft" rows="2" :maxlength="MAX_CHARS"
              placeholder="Escreva do seu jeito. Ex.: minha filha tem 1 ano e 3 meses e tomou tudo até 1 ano" @keydown="onKeydown"></textarea>
            <button v-if="streaming" type="button" class="acolhe-primary vac-send" @click="stop"><Square :size="16" aria-hidden="true" /> Parar</button>
            <button v-else type="submit" class="acolhe-primary vac-send" :disabled="!canSend"><Send :size="16" aria-hidden="true" /> Enviar</button>
          </div>
          <p class="vac-hint">A conversa fica só neste navegador e some ao recarregar a página. {{ draft.length }}/{{ MAX_CHARS }}</p>
        </form>
      </section>

      <aside class="vac-side" aria-label="Sua caderneta nesta conversa">
        <section class="vac-card vac-card--note">
          <h3>O que você me contou</h3>
          <dl v-if="profileLines.length" class="vac-profile">
            <template v-for="[k, v] in profileLines" :key="k"><dt>{{ k }}</dt><dd>{{ v }}</dd></template>
          </dl>
          <p v-else class="vac-empty">Ainda nada por aqui. O que você contar fica guardado só durante esta conversa, para não precisar repetir.</p>
        </section>

        <section class="vac-card">
          <h3>Como estão as vacinas</h3>
          <template v-if="plan">
            <p class="vac-empty">Calculado direto do calendário oficial, não pela IA.</p>
            <div v-for="g in planGroups" :key="g.status" class="vac-group" :data-status="g.status">
              <p class="vac-group-title"><component :is="STATUS_ICON[g.status]" :size="17" aria-hidden="true" /> {{ g.label }}</p>
              <ul>
                <li v-for="item in g.items" :key="item.vaccine + item.detail"><strong>{{ item.name.split(" (")[0] }}</strong> {{ item.detail }}</li>
              </ul>
            </div>
          </template>
          <p v-else class="vac-empty">Assim que eu souber a idade, a situação aparece aqui, separada entre o que colocar em dia, o que conferir e o que vem por aí.</p>
        </section>

        <details class="vac-card vac-backstage">
          <summary>
            <Cpu :size="17" aria-hidden="true" /> Bastidores da IA
            <span class="vac-backstage-total">{{ sessionTokens.toLocaleString("pt-BR") }} tokens</span>
          </summary>
          <p class="vac-backstage-title">Uso de tokens</p>
          <div class="vac-meter" role="meter" :aria-valuenow="sessionTokens" aria-valuemin="0" :aria-valuemax="SESSION_TOKEN_BUDGET" aria-label="Tokens usados nesta conversa">
            <span :style="{ width: budgetPercent + '%' }"></span>
          </div>
          <p class="vac-meter-label">{{ sessionTokens.toLocaleString("pt-BR") }} de {{ SESSION_TOKEN_BUDGET.toLocaleString("pt-BR") }} nesta conversa</p>
          <table v-if="lastUsage" class="vac-usage">
            <caption class="vac-sr">Tokens da última mensagem</caption>
            <thead><tr><th scope="col">Última mensagem</th><th scope="col">Entrada</th><th scope="col">Saída</th></tr></thead>
            <tbody>
              <tr><th scope="row">Classificação</th><td>{{ lastUsage.classificacao.prompt_tokens }}</td><td>{{ lastUsage.classificacao.completion_tokens }}</td></tr>
              <tr><th scope="row">Resposta</th><td>{{ lastUsage.resposta.prompt_tokens }}</td><td>{{ lastUsage.resposta.completion_tokens }}</td></tr>
            </tbody>
          </table>
          <ul v-if="lastContext || lastMode" class="vac-facts">
            <li v-if="lastContext">Base enviada: {{ lastContext.trechos.length }} trecho(s), cerca de {{ lastContext.tokens_estimados }} tokens (a base completa tem cerca de {{ lastContext.tokens_base_completa }})</li>
            <li v-if="lastMode?.historico">Histórico enviado: {{ lastMode.historico.mensagens }} mensagem(ns){{ lastMode.historico.descartadas ? `, ${lastMode.historico.descartadas} antiga(s) deixada(s) de fora` : "" }}</li>
            <li v-if="lastMode">Modo: {{ lastMode.modo === "ia" ? "IA" : "sem IA" }}{{ lastMode.modelo ? ` (${lastMode.modelo})` : "" }}{{ lastMode.motivos.length ? ` · ${lastMode.motivos.join(", ")}` : "" }}</li>
          </ul>
          <template v-if="lastClassification">
            <p class="vac-backstage-title">Como a última mensagem foi entendida</p>
            <p class="vac-badge" :data-status="lastClassification.origem === 'local' ? 'verificar' : 'em_dia'">{{ ORIGIN_LABEL[lastClassification.origem] }}</p>
            <ol v-if="lastClassification.tentativas.length" class="vac-attempts">
              <li v-for="(t, i) in lastClassification.tentativas" :key="i">{{ t.ok ? "válido" : `inválido: ${t.error}` }}</li>
            </ol>
            <pre>{{ JSON.stringify(lastClassification.dados, null, 2) }}</pre>
          </template>
        </details>
      </aside>
    </div>
    <p class="vac-sr" role="status" aria-live="polite">{{ announcement }}</p>
  </main>
</template>

<style>
.vac {
  --vac-cream: #fffaf1;
  --vac-sand: #fbf1db;
  --vac-sun: #fde9bd;
  --vac-rose: #f2a7a0;
  --vac-ochre-line: #efd9a8;
  --vac-ink-warm: #3d3426;
  --vac-shadow: 0 10px 30px -18px rgba(120, 84, 20, 0.35);
}
.high-contrast .vac { --vac-cream: #ffffff; --vac-sand: #ffffff; --vac-sun: #ffffff; --vac-ochre-line: #555555; --vac-shadow: none; }

.vac-hero {
  display: grid; grid-template-columns: minmax(0, 720px) minmax(200px, 340px); justify-content: space-around; align-items: center; gap: 2rem 3rem;
  padding: 2rem 2.25rem; border-radius: 32px; border: 1px solid var(--vac-ochre-line);
  background: radial-gradient(120% 140% at 100% 0%, var(--vac-sun) 0%, var(--vac-cream) 55%, var(--vac-cream) 100%);
  box-shadow: var(--vac-shadow);
}
.vac-eyebrow { display: inline-flex; align-items: center; gap: 0.4rem; margin: 0; padding: 0.3rem 0.8rem; border-radius: 999px; background: var(--g-surface); color: var(--ac-green); font-weight: 700; font-size: 0.9em; }
.vac-hero h2 { margin-top: 0.9rem; font-size: clamp(1.8rem, 3.2vw, 2.6rem); line-height: 1.15; color: var(--ac-ink); max-width: 24ch; }
.vac-lead { margin-top: 0.75rem; max-width: 58ch; font-size: 1.08em; line-height: 1.65; color: var(--vac-ink-warm); }
.vac-steps { display: flex; flex-wrap: wrap; gap: 0.6rem; margin: 1.25rem 0 0; padding: 0; list-style: none; }
.vac-steps li { display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.4rem 0.9rem 0.4rem 0.4rem; border-radius: 999px; background: var(--g-surface); border: 1px solid var(--vac-ochre-line); font-weight: 600; color: var(--vac-ink-warm); }
.vac-steps span { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%; background: var(--ac-green); color: var(--ac-on-color); font-size: 0.85em; }
.vac-hero-art { width: 100%; height: auto; }

.vac-notice { display: flex; gap: 0.6rem; align-items: flex-start; margin: 1.25rem 0 0; padding-top: 1rem; border-top: 1px dashed var(--vac-ochre-line); color: var(--ac-muted); font-size: 0.93em; line-height: 1.5; max-width: 72ch; }
.vac-notice svg { flex: none; color: var(--ac-green); margin-top: 0.1rem; }

.vac-grid { display: grid; grid-template-columns: minmax(0, 1.65fr) minmax(300px, 1fr); gap: 1.5rem; margin-top: 1.5rem; align-items: start; }

.vac-chat { display: flex; flex-direction: column; border: 1px solid var(--vac-ochre-line); border-radius: 28px; background: var(--vac-cream); overflow: hidden; box-shadow: var(--vac-shadow); }
.vac-chat-head { display: flex; align-items: center; gap: 0.8rem; padding: 1rem 1.25rem; border-bottom: 1px solid var(--vac-ochre-line); background: var(--g-surface); }
.vac-chat-head .vac-link { margin-left: auto; }
.vac-avatar { flex: none; display: grid; place-items: center; width: 44px; height: 44px; border-radius: 50%; background: var(--ac-green-soft); color: var(--ac-green); }
.vac-chat-title { margin: 0; font-weight: 700; color: var(--ac-ink); }
.vac-chat-sub { margin: 0; font-size: 0.88em; color: var(--ac-muted); }
.vac-log { display: flex; flex-direction: column; gap: 1rem; padding: 1.5rem 1.25rem; min-height: 420px; max-height: 64vh; overflow-y: auto; }
.vac-msg { display: flex; flex-direction: column; gap: 0.45rem; max-width: 86%; animation: acolhe-in 220ms ease; }
.vac-msg--user { align-self: flex-end; align-items: flex-end; }
.vac-bubble { margin: 0; padding: 0.85rem 1.1rem; border-radius: 20px; line-height: 1.6; white-space: pre-line; }
.vac-msg--assistant .vac-bubble { background: var(--g-surface); border: 1px solid var(--vac-ochre-line); border-bottom-left-radius: 6px; color: var(--vac-ink-warm); }
.vac-msg--user .vac-bubble { background: var(--ac-blue); color: var(--ac-on-color); border-bottom-right-radius: 6px; }
.vac-safety { margin: 0; padding: 0.75rem 1rem; border-radius: 14px; background: var(--ac-urgent-soft); color: var(--ac-urgent); font-weight: 600; }
.vac-starters { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0.6rem; }
.vac-chip { display: flex; align-items: center; gap: 0.6rem; min-height: 52px; padding: 0.6rem 0.9rem; border: 1px solid var(--vac-ochre-line); border-radius: 16px; background: var(--g-surface); color: var(--ac-ink); font: inherit; cursor: pointer; text-align: left; transition: background-color var(--ac-dur) ease, transform var(--ac-dur) ease; }
.vac-chip svg { flex: none; color: var(--ac-green); }
.vac-chip:hover { background: var(--vac-sand); transform: translateY(-1px); }
.vac-actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.vac-action { min-height: 42px; border-radius: 999px; text-decoration: none; }
.vac-sources { display: flex; flex-wrap: wrap; gap: 0.4rem; margin: 0; padding: 0; list-style: none; }
.vac-sources a { display: inline-flex; align-items: center; gap: 0.25rem; padding: 0.22rem 0.65rem; border-radius: 999px; background: var(--ac-green-soft); color: var(--ac-green); font-size: 0.85em; text-decoration: none; }
.vac-sources a:hover { text-decoration: underline; }
.vac-caption { margin: 0; color: var(--ac-muted); font-size: 0.82em; }
.vac-typing { display: inline-flex; gap: 5px; }
.vac-typing span { width: 7px; height: 7px; border-radius: 50%; background: var(--g-ochre); animation: vac-blink 1s infinite ease-in-out; }
.vac-typing span:nth-child(2) { animation-delay: 0.15s; }
.vac-typing span:nth-child(3) { animation-delay: 0.3s; }
@keyframes vac-blink { 50% { opacity: 0.25; } }

.vac-form { padding: 1rem 1.25rem 1.1rem; border-top: 1px solid var(--vac-ochre-line); background: var(--g-surface); }
.vac-input-row { display: flex; gap: 0.6rem; align-items: stretch; }
.vac-input-row textarea { flex: 1; min-height: 56px; padding: 0.8rem 1rem; border: 1px solid var(--vac-ochre-line); border-radius: 18px; background: var(--vac-cream); color: var(--ac-ink); font: inherit; resize: vertical; }
.vac-input-row textarea::placeholder { color: var(--ac-muted); }
.vac-input-row textarea:focus-visible { outline: 2px solid var(--ac-blue); outline-offset: 1px; }
.vac-send { border-radius: 18px; }
.vac-send:disabled { opacity: 0.45; cursor: not-allowed; }
.vac-hint { margin: 0.5rem 0 0; color: var(--ac-muted); font-size: 0.85em; }
.vac-warning { margin: 0 0 0.6rem; padding: 0.6rem 0.8rem; border-radius: 12px; background: var(--ac-urgent-soft); color: var(--ac-urgent); }

.vac-side { display: flex; flex-direction: column; gap: 1rem; }
.vac-card { padding: 1.2rem 1.3rem; border: 1px solid var(--ac-line); border-radius: 24px; background: var(--g-surface); }
.vac-card h3 { font-size: 1.08em; color: var(--ac-ink); }
.vac-card--note { background: var(--vac-sand); border-color: var(--vac-ochre-line); background-image: repeating-linear-gradient(transparent 0 31px, rgba(201, 138, 18, 0.12) 31px 32px); }
.vac-link { display: inline-flex; align-items: center; gap: 0.3rem; min-height: 40px; padding: 0 0.6rem; border: 0; border-radius: 999px; background: none; color: var(--ac-blue); font: inherit; font-size: 0.92em; cursor: pointer; }
.vac-link:hover { background: var(--vac-sand); }
.vac-empty { margin: 0.45rem 0 0; color: var(--ac-muted); font-size: 0.93em; line-height: 1.55; }
.vac-profile { display: grid; grid-template-columns: auto 1fr; gap: 0.4rem 0.9rem; margin: 0.8rem 0 0; }
.vac-profile dt { color: var(--ac-muted); }
.vac-profile dd { margin: 0; font-weight: 700; color: var(--vac-ink-warm); }

.vac-group { margin-top: 0.8rem; padding: 0.75rem 0.9rem; border-radius: 16px; background: var(--vac-cream); }
.vac-group-title { display: flex; align-items: center; gap: 0.4rem; margin: 0; font-weight: 700; font-size: 0.95em; }
.vac-group ul { margin: 0.45rem 0 0; padding-left: 1.1rem; line-height: 1.5; font-size: 0.92em; color: var(--vac-ink-warm); }
.vac-group li + li { margin-top: 0.3rem; }
.vac-group[data-status="pendente"] { background: var(--ac-urgent-soft); }
.vac-group[data-status="pendente"] .vac-group-title { color: var(--ac-urgent); }
.vac-group[data-status="verificar"], .vac-group[data-status="periodica"] { background: var(--vac-sand); }
.vac-group[data-status="verificar"] .vac-group-title, .vac-group[data-status="periodica"] .vac-group-title { color: #7a5508; }
.vac-group[data-status="proxima"] { background: var(--g-blue-soft); }
.vac-group[data-status="proxima"] .vac-group-title { color: var(--ac-blue); }
.vac-group[data-status="em_dia"] { background: var(--ac-green-soft); }
.vac-group[data-status="em_dia"] .vac-group-title { color: var(--ac-green); }
.vac-group[data-status="fora_da_idade"] .vac-group-title { color: var(--ac-muted); }

.vac-backstage summary { display: flex; align-items: center; gap: 0.45rem; min-height: 40px; font-weight: 700; color: var(--ac-blue); cursor: pointer; }
.vac-backstage-total { margin-left: auto; padding: 0.1rem 0.6rem; border-radius: 999px; background: var(--g-blue-soft); font-size: 0.82em; font-weight: 600; font-variant-numeric: tabular-nums; }
.vac-backstage-title { margin: 1rem 0 0; font-weight: 700; font-size: 0.92em; color: var(--ac-ink); }
.vac-badge { display: inline-block; margin: 0.5rem 0 0; padding: 0.15rem 0.6rem; border-radius: 999px; font-size: 0.8em; font-weight: 700; background: var(--vac-sand); color: var(--ac-ink); }
.vac-badge[data-status="em_dia"] { background: var(--ac-green-soft); color: var(--ac-green); }
.vac-meter { height: 10px; margin-top: 0.6rem; border-radius: 999px; background: var(--vac-sand); overflow: hidden; }
.vac-meter span { display: block; height: 100%; background: var(--ac-green); transition: width 300ms ease; }
.vac-meter-label { margin: 0.35rem 0 0; font-size: 0.88em; color: var(--ac-muted); }
.vac-usage { width: 100%; margin-top: 0.8rem; border-collapse: collapse; font-size: 0.9em; }
.vac-usage th, .vac-usage td { padding: 0.3rem 0.2rem; border-bottom: 1px solid var(--ac-line); text-align: right; font-variant-numeric: tabular-nums; }
.vac-usage th:first-child { text-align: left; font-weight: 500; }
.vac-usage thead th { color: var(--ac-muted); font-weight: 600; }
.vac-facts { margin: 0.7rem 0 0; padding-left: 1.1rem; font-size: 0.88em; line-height: 1.5; color: var(--ac-muted); }
.vac-backstage pre { margin: 0.6rem 0 0; padding: 0.75rem; border-radius: 12px; background: var(--vac-cream); border: 1px solid var(--vac-ochre-line); font-size: 0.78em; line-height: 1.45; overflow-x: auto; }
.vac-attempts { margin: 0.5rem 0 0; padding-left: 1.2rem; font-size: 0.85em; color: var(--ac-muted); }
.vac-sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }

@media (max-width: 1100px) {
  .vac-grid { grid-template-columns: 1fr; }
  .vac-log { max-height: none; }
}
@media (max-width: 700px) {
  .vac-hero { grid-template-columns: 1fr; padding: 1.5rem; border-radius: 24px; }
  .vac-hero-art { display: none; }
  .vac-starters { grid-template-columns: 1fr; }
  .vac-msg { max-width: 100%; }
  .vac-input-row { flex-direction: column; }
}
</style>
