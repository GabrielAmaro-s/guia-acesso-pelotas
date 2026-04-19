<script setup>
defineProps({
  textPercent: {
    type: String,
    required: true
  },
  highContrast: {
    type: Boolean,
    required: true
  }
});

defineEmits(["increase-text", "decrease-text", "toggle-contrast"]);
</script>

<template>
  <section class="accessibility-bar" aria-label="Controles de acessibilidade">
    <p class="accessibility-text">Tamanho do texto: <strong>{{ textPercent }}</strong></p>

    <div class="accessibility-buttons">
      <button type="button" @click="$emit('decrease-text')" aria-label="Diminuir tamanho do texto">
        A-
      </button>
      <button type="button" @click="$emit('increase-text')" aria-label="Aumentar tamanho do texto">
        A+
      </button>
      <button
        type="button"
        class="contrast-button"
        @click="$emit('toggle-contrast')"
        :aria-pressed="highContrast"
      >
        {{ highContrast ? "Desativar alto contraste" : "Ativar alto contraste" }}
      </button>
    </div>
  </section>
</template>
