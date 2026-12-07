<template>
    <YmDialog :open="!!target" :title="$t('YMModeration.Report.Title')" test-id="report-dialog" @close="close">
        <p v-if="done" class="ym-form-done" role="status" data-test="report-done">
            {{ $t('YMModeration.Report.Sent') }}
        </p>
        <form v-else-if="target" class="ym-form" novalidate @submit.prevent="submit">
            <div class="ym-form-target">
                <span class="ym-mod-dim">{{ $t(`YMModeration.Targets.${target.type}`) }}:</span>
                {{ target.label || target.id }}
            </div>
            <label>
                <span>{{ $t('YMModeration.Report.Reason') }}</span>
                <select v-model="reason" data-test="report-reason">
                    <option value="" disabled>{{ $t('YMModeration.Report.ChooseReason') }}</option>
                    <option v-for="r in COMPLAINT_REASONS" :key="r" :value="r">{{ $t(`YMModeration.Reasons.${r}`) }}</option>
                </select>
            </label>
            <label>
                <span>{{ $t('YMModeration.Report.Details') }}</span>
                <textarea
                    v-model="details"
                    rows="4"
                    :maxlength="MAX_DETAILS_LENGTH"
                    :placeholder="$t('YMModeration.Report.DetailsPlaceholder')"
                ></textarea>
            </label>
            <p v-if="error" class="ym-form-error" role="alert">{{ error }}</p>
            <div class="ym-form-actions">
                <button class="ym-chip" type="button" @click="close">{{ $t('YMModeration.Cancel') }}</button>
                <button class="ym-chip ym-chip-brand" type="submit" :disabled="busy">
                    {{ busy ? $t('YMModeration.Working') : $t('YMModeration.Report.Submit') }}
                </button>
            </div>
        </form>
        <div v-if="done" class="ym-form-actions">
            <router-link class="ym-chip" :to="{ name: 'YmMyComplaints' }" @click="close">
                {{ $t('YMModeration.Mine.Title') }}
            </router-link>
            <button class="ym-chip ym-chip-brand" type="button" @click="close">{{ $t('YMModeration.Done') }}</button>
        </div>
    </YmDialog>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

import { useT } from '@/i18n'
import { COMPLAINT_REASONS, ComplaintReason, MAX_DETAILS_LENGTH, sendComplaint, validateComplaint } from '@/ym/moderation'
import { closeReport, reportTarget as target } from './reportTarget'
import YmDialog from './YmDialog.vue'

const { t } = useT()

const reason = ref<ComplaintReason | ''>('')
const details = ref('')
const error = ref('')
const busy = ref(false)
const done = ref(false)

watch(target, () => {
    reason.value = ''
    details.value = ''
    error.value = ''
    done.value = false
})

function close() {
    if (!busy.value) closeReport()
}

async function submit() {
    const current = target.value
    if (!current) return
    const input = { target: current, reason: reason.value, details: details.value }
    const invalid = validateComplaint(input)
    if (invalid) {
        error.value = t(`YMModeration.Errors.${invalid}`)
        return
    }

    busy.value = true
    error.value = ''
    try {
        const res = await sendComplaint(input)
        if (res.ok) done.value = true
        else error.value = res.message
    } finally {
        busy.value = false
    }
}
</script>
