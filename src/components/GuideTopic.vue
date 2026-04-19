<script setup>
defineProps({
  title: {
    type: String,
    required: true
  },
  description: {
    type: String,
    required: true
  },
  steps: {
    type: Array,
    required: true
  },
  hint: {
    type: String,
    required: true
  }
});
</script>

<template>
  <article class="topic-card">
    <h3>{{ title }}</h3>
    <p>{{ description }}</p>
    <ol>
      <li v-for="step in steps" :key="step">{{ step }}</li>
    </ol>
    <p class="topic-hint"><strong>Dica:</strong> {{ hint }}</p>
  </article>
</template>
