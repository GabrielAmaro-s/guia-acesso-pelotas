// Leitura em voz alta, compartilhada por todo o site.
// Um estado só: começar a ler em um lugar para a leitura em qualquer outro.
import { onBeforeUnmount, ref } from "vue";

const supported = ref(typeof window !== "undefined" && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window);
const speakingId = ref(null);
let current = null;

function stop() {
  if (current) {
    current.onend = current.onerror = null;
    window.speechSynthesis.cancel();
    current = null;
  }
  speakingId.value = null;
}

function speak(id, text, { rate = 0.9, onError } = {}) {
  if (!supported.value || !text) return;
  stop();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "pt-BR";
  utterance.rate = rate;
  utterance.onend = () => { if (current === utterance) { current = null; speakingId.value = null; } };
  utterance.onerror = () => { if (current === utterance) { current = null; speakingId.value = null; onError?.(); } };
  current = utterance;
  speakingId.value = id;
  window.speechSynthesis.speak(utterance);
}

// Liga e desliga a leitura de um trecho (um botão "Ouvir" / "Parar").
function toggle(id, text, options) {
  if (speakingId.value === id) stop();
  else speak(id, text, options);
}

export function useSpeech({ stopOnUnmount = true } = {}) {
  // Sair da página para a leitura que ela começou.
  if (stopOnUnmount) onBeforeUnmount(stop);
  return { supported, speakingId, speak, stop, toggle, isSpeaking: (id) => speakingId.value === id };
}
