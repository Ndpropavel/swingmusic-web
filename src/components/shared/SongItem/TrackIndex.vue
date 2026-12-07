<template>
  <div
    class="index t-center ellip"
    :class="{ 'ready': !showInlineFavIcon }"
    @click.prevent="$emit('addToFav')"
    @dblclick.prevent.stop="() => {}"
  >
    <div class="text">
      {{ index }}
    </div>
    <div v-if="!showInlineFavIcon" class="heart-icon">
      <HeartSvg :state="is_fav" :no_emit="true" />
    </div>
  </div>
</template>

<script setup lang="ts">
import HeartSvg from "../HeartSvg.vue";

defineProps<{
  index: number | string;
  is_fav: boolean | undefined;
  showInlineFavIcon: boolean;
}>();

defineEmits<{
  (e: "addToFav"): void;
}>();
</script>
