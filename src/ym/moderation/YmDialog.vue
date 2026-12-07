<template>
    <Teleport to="body">
        <div v-if="open" class="ym-dialog-backdrop" @mousedown.self="emit('close')">
            <div
                class="ym-dialog"
                role="dialog"
                aria-modal="true"
                :aria-labelledby="titleId"
                :data-test="testId"
                @keydown.esc.stop="emit('close')"
            >
                <header class="ym-dialog-head">
                    <h2 :id="titleId">{{ title }}</h2>
                    <button type="button" class="ym-dialog-close" :aria-label="$t('YMModeration.Close')" @click="emit('close')">
                        &times;
                    </button>
                </header>
                <slot />
            </div>
        </div>
    </Teleport>
</template>

<script setup lang="ts">
import { useId } from 'vue'

defineProps<{ open: boolean; title: string; testId?: string }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const titleId = `ym-dialog-${useId()}`
</script>
