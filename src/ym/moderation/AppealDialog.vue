<template>
    <YmDialog :open="open" :title="$t('YMModeration.Appeal.Title')" test-id="appeal-dialog" @close="close">
        <p v-if="done" class="ym-form-done" role="status" data-test="appeal-done">
            {{ $t('YMModeration.Appeal.Accepted') }}
        </p>
        <form v-else class="ym-form" novalidate @submit.prevent="submit">
            <p class="ym-form-hint">{{ $t('YMModeration.Appeal.Hint') }}</p>
            <label>
                <span>{{ $t('YMModeration.Appeal.Login') }}</span>
                <input v-model="login" type="text" autocomplete="username" autocapitalize="off" spellcheck="false" />
            </label>
            <label>
                <span>{{ $t('YMModeration.Appeal.Reason') }}</span>
                <textarea
                    v-model="reason"
                    rows="5"
                    :maxlength="MAX_REASON_LENGTH"
                    :placeholder="$t('YMModeration.Appeal.ReasonPlaceholder')"
                ></textarea>
            </label>
            <p v-if="error" class="ym-form-error" role="alert">{{ error }}</p>
            <div class="ym-form-actions">
                <button class="ym-chip" type="button" @click="close">{{ $t('YMModeration.Cancel') }}</button>
                <button class="ym-chip ym-chip-brand" type="submit" :disabled="busy">
                    {{ busy ? $t('YMModeration.Working') : $t('YMModeration.Appeal.Submit') }}
                </button>
            </div>
        </form>
        <div v-if="done" class="ym-form-actions">
            <button class="ym-chip ym-chip-brand" type="button" @click="close">{{ $t('YMModeration.Done') }}</button>
        </div>
    </YmDialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

import { useT } from '@/i18n'
import { MAX_REASON_LENGTH, sendAppeal, validateAppeal } from '@/ym/moderation'
import YmDialog from './YmDialog.vue'

const props = withDefaults(defineProps<{ open: boolean; initialLogin?: string }>(), { initialLogin: '' })
const emit = defineEmits<{ (e: 'close'): void }>()

const { t } = useT()

const login = ref(props.initialLogin)
const reason = ref('')
const error = ref('')
const busy = ref(false)
const done = ref(false)

watch(
    () => props.open,
    open => {
        if (!open) return
        login.value = props.initialLogin
        reason.value = ''
        error.value = ''
        done.value = false
    }
)

function close() {
    if (!busy.value) emit('close')
}

async function submit() {
    const input = { login: login.value, reason: reason.value }
    const invalid = validateAppeal(input)
    if (invalid) {
        error.value = t(`YMModeration.Errors.${invalid}`)
        return
    }

    busy.value = true
    error.value = ''
    try {
        const res = await sendAppeal(input)
        if (res.ok) done.value = true
        else error.value = res.message
    } finally {
        busy.value = false
    }
}
</script>
