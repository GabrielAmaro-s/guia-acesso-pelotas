<script setup>
import { computed, ref } from "vue";
import { RouterView } from "vue-router";
import AccessibilityBar from "./components/AccessibilityBar.vue";
import SiteFooter from "./components/SiteFooter.vue";
import SiteHeader from "./components/SiteHeader.vue";

const fontScale = ref(1);
const highContrast = ref(false);

const textPercent = computed(() => `${Math.round(fontScale.value * 100)}%`);

function increaseText() {
  fontScale.value = Math.min(1.25, Number((fontScale.value + 0.05).toFixed(2)));
}

function decreaseText() {
  fontScale.value = Math.max(0.95, Number((fontScale.value - 0.05).toFixed(2)));
}

function toggleContrast() {
  highContrast.value = !highContrast.value;
}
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
  </div>
</template>
