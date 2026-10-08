<script setup>
import { computed, ref, watch } from "vue";
import { RouterView } from "vue-router";
import AccessibilityBar from "./components/AccessibilityBar.vue";
import SiteFooter from "./components/SiteFooter.vue";
import SiteHeader from "./components/SiteHeader.vue";
import GuideChatbot from "./components/GuideChatbot.vue";

const FONT_SCALE_STORAGE_KEY = "guia-acesso-font-scale";
const HIGH_CONTRAST_STORAGE_KEY = "guia-acesso-high-contrast";
const MIN_FONT_SCALE = 0.95;
const MAX_FONT_SCALE = 1.25;

const fontScale = ref(getStoredFontScale());
const highContrast = ref(getStoredHighContrast());

const textPercent = computed(() => `${Math.round(fontScale.value * 100)}%`);

function increaseText() {
  fontScale.value = Math.min(MAX_FONT_SCALE, Number((fontScale.value + 0.05).toFixed(2)));
}

function decreaseText() {
  fontScale.value = Math.max(MIN_FONT_SCALE, Number((fontScale.value - 0.05).toFixed(2)));
}

function toggleContrast() {
  highContrast.value = !highContrast.value;
}

function getStoredFontScale() {
  const preference = getStoredPreference(FONT_SCALE_STORAGE_KEY);
  if (preference === null || preference.trim() === "") return 1;
  const storedValue = Number(preference);

  if (!Number.isFinite(storedValue)) {
    return 1;
  }

  return Math.min(MAX_FONT_SCALE, Math.max(MIN_FONT_SCALE, storedValue));
}

function getStoredHighContrast() {
  if (typeof window === "undefined") {
    return false;
  }

  return getStoredPreference(HIGH_CONTRAST_STORAGE_KEY) === "true";
}

function getStoredPreference(key) {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storePreference(key, value) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Accessibility controls still work for the current session if storage is blocked.
  }
}

watch(fontScale, (value) => {
  storePreference(FONT_SCALE_STORAGE_KEY, String(value));
});

watch(highContrast, (value) => {
  storePreference(HIGH_CONTRAST_STORAGE_KEY, String(value));
});
</script>

<template>
  <a class="skip-link" href="#conteudo">Pular para o conteúdo principal</a>

  <div class="app-shell" :class="{ 'high-contrast': highContrast }" :style="{ '--font-scale': fontScale }">
    <SiteHeader />

    <AccessibilityBar
      :high-contrast="highContrast"
      :text-percent="textPercent"
      @increase-text="increaseText"
      @decrease-text="decreaseText"
      @toggle-contrast="toggleContrast"
    />

    <RouterView />
    <SiteFooter />
    <GuideChatbot />
  </div>
</template>
