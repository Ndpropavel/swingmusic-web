<template>
    <YmDialog :open="!!request" :title="title" test-id="resolve-dialog" @close="close">
        <form v-if="request" class="ym-form" novalidate @submit.prevent="submit">
            <p class="ym-form-hint">{{ $t(`YMModeration.Resolve.Hint.${request.action}`, { target: request.complaint.targetId }) }}</p>
            <fieldset v-if="request.action === 'ban'">
                <legend>{{ $t('YMModeration.Ban.Duration') }}</legend>
                <div class="ym-segments">
                    <label v-for="d in BAN_DURATIONS" :key="d">
                        <input v-model="duration" type="radio" name="resolve-duration" :value="d" />
                        <span>{{ $t(`YMModeration.Durations.${d}`) }}</span>
                    </label>
                </div>
            </fieldset>
            <label>
                <span>{{ $t('YMModeration.Resolve.Note') }}</span>
                <textarea v-model="note" rows="3" :maxlength="MAX_REASON_LENGTH" :placeholder="$t('YMModeration.Resolve.NotePlaceholder')"></textarea>
            </label>
            <p v-if="error" class="ym-form-error" role="alert" data-test="resolve-error">{{ error }}</p>
            <div class="ym-form-actions">
                <button class="ym-chip" type="button" @click="close">{{ $t('YMModeration.Cancel') }}</button>
                <button
                    class="ym-chip"
                    :class="request.action === 'ban' ? 'ym-chip-danger solid' : 'ym-chip-brand'"
                    type="submit"
                    :disabled="busy"
                >
                    {{ busy ? $t('YMModeration.Working') : $t(`YMModeration.Actions.${request.action}`) }}
                </button>
            </div>
        </form>
    </YmDialog>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import { useT } from '@/i18n'
import { BAN_DURATIONS, BanDuration, Complaint, MAX_REASON_LENGTH, ResolveRequest, resolveComplaint } from '@/ym/moderation'
import YmDialog from './YmDialog.vue'

const props = defineProps<{ request: ResolveRequest | null }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'resolved', id: number, updated: Complaint | null): void }>()

const { t } = useT()

const note = ref('')
const duration = ref<BanDuration>('7d')
const error = ref('')
const busy = ref(false)

const title = computed(() =>
    props.request ? t('YMModeration.Resolve.Title', { action: t(`YMModeration.Actions.${props.request.action}`), id: props.request.complaint.id }) : ''
)

watch(
    () => props.request,
    () => {
        note.value = ''
        duration.value = '7d'
        error.value = ''
    }
)

function close() {
    if (!busy.value) emit('close')
}

async function submit() {
    const request = props.request
    if (!request) return
    busy.value = true
    error.value = ''
    try {
        const res = await resolveComplaint(request.complaint.id, {
            action: request.action,
            note: note.value,
            banDuration: duration.value,
        })
        if (res.ok) emit('resolved', request.complaint.id, res.data)
        // shown exactly as the server phrases it
        else error.value = res.message
    } finally {
        busy.value = false
    }
}
</script>
