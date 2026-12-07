<template>
    <div class="ym-banned" role="alert" data-test="banned-notice">
        <h3>{{ $t('YMModeration.Banned.Title') }}</h3>
        <p v-if="notice.message" class="ym-banned-msg">{{ notice.message }}</p>
        <dl>
            <template v-if="notice.reason && !notice.message.includes(notice.reason)">
                <dt>{{ $t('YMModeration.Banned.Reason') }}</dt>
                <dd>{{ notice.reason }}</dd>
            </template>
            <dt>{{ $t('YMModeration.Banned.Until') }}</dt>
            <dd>{{ notice.until ? formatDate(notice.until) : $t('YMModeration.Banned.Forever') }}</dd>
        </dl>
        <div class="ym-banned-actions">
            <button type="button" class="ym-chip ym-chip-brand" data-test="appeal-open" @click="appealOpen = true">
                {{ $t('YMModeration.Banned.Appeal') }}
            </button>
            <button type="button" class="ym-chip" @click="clearBanNotice">{{ $t('YMModeration.Banned.Back') }}</button>
        </div>
        <AppealDialog :open="appealOpen" :initial-login="notice.login" @close="appealOpen = false" />
    </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'

import { BanNotice, clearBanNotice } from '@/ym/banNotice'
import { formatDate } from './format'
import AppealDialog from './AppealDialog.vue'

defineProps<{ notice: BanNotice }>()

const appealOpen = ref(false)
</script>

<style lang="scss">
.ym-banned {
    width: min(24rem, 92%);
    margin: 1.5rem auto 0;
    padding: 1.1rem 1.25rem;
    border-radius: 1rem;
    border: 1px solid rgba(255, 107, 107, 0.35);
    background: rgba(255, 107, 107, 0.08);
    color: var(--nx-text, #f2f2f5);
    text-align: left;

    h3 {
        margin: 0 0 0.5rem;
        font-size: 1.05rem;
        color: var(--nx-danger, #ff6b6b);
    }

    .ym-banned-msg {
        margin: 0 0 0.75rem;
        line-height: 1.4;
        overflow-wrap: anywhere;
    }

    dl {
        display: grid;
        grid-template-columns: max-content minmax(0, 1fr);
        gap: 0.3rem 0.75rem;
        margin: 0 0 1rem;
        font-size: 0.88rem;
    }

    dt {
        color: var(--nx-text-dim, #8f8b9c);
    }

    dd {
        margin: 0;
        overflow-wrap: anywhere;
    }

    .ym-banned-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 0.5rem;
    }
}
</style>
