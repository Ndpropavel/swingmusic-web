<template>
    <YmDialog :open="!!username" :title="$t('YMModeration.Ban.Title', { user: username ?? '' })" test-id="ban-dialog" @close="close">
        <form class="ym-form" novalidate @submit.prevent="submit">
            <label>
                <span>{{ $t('YMModeration.Ban.Reason') }}</span>
                <textarea
                    v-model="reason"
                    rows="3"
                    :maxlength="MAX_REASON_LENGTH"
                    :placeholder="$t('YMModeration.Ban.ReasonPlaceholder')"
                ></textarea>
            </label>
            <fieldset>
                <legend>{{ $t('YMModeration.Ban.Duration') }}</legend>
                <div class="ym-segments">
                    <label v-for="d in BAN_DURATIONS" :key="d">
                        <input v-model="duration" type="radio" name="ban-duration" :value="d" />
                        <span>{{ $t(`YMModeration.Durations.${d}`) }}</span>
                    </label>
                </div>
            </fieldset>
            <p v-if="error" class="ym-form-error" role="alert" data-test="ban-error">{{ error }}</p>
            <div class="ym-form-actions">
                <button class="ym-chip" type="button" @click="close">{{ $t('YMModeration.Cancel') }}</button>
                <button class="ym-chip ym-chip-danger solid" type="submit" :disabled="busy">
                    {{ busy ? $t('YMModeration.Working') : $t('YMModeration.Ban.Submit') }}
                </button>
            </div>
        </form>
    </YmDialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

import { useT } from '@/i18n'
import { BAN_DURATIONS, BanDuration, MAX_REASON_LENGTH, banUser, validateReason } from '@/ym/moderation'
import YmDialog from './YmDialog.vue'

/** `username` opens the dialog; null keeps it closed. */
const props = defineProps<{ username: string | null }>()
const emit = defineEmits<{ (e: 'close'): void; (e: 'banned', username: string, message: string): void }>()

const { t } = useT()

const reason = ref('')
const duration = ref<BanDuration>('7d')
const error = ref('')
const busy = ref(false)

watch(
    () => props.username,
    () => {
        reason.value = ''
        duration.value = '7d'
        error.value = ''
    }
)

function close() {
    if (!busy.value) emit('close')
}

async function submit() {
    const username = props.username
    if (!username) return
    const invalid = validateReason(reason.value)
    if (invalid) {
        error.value = t(`YMModeration.Errors.${invalid}`)
        return
    }

    busy.value = true
    error.value = ''
    try {
        const res = await banUser(username, { reason: reason.value, duration: duration.value })
        if (res.ok) emit('banned', username, res.data)
        else error.value = res.message
    } finally {
        busy.value = false
    }
}
</script>
