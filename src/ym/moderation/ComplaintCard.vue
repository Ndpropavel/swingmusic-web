<template>
    <li class="ym-mod-card ym-complaint" :data-test="`complaint-${complaint.id}`">
        <header class="ym-complaint-head">
            <span class="ym-badge" :class="complaint.status">{{ statusLabel(complaint.status) }}</span>
            <span class="ym-complaint-kind">{{ kindLabel }}</span>
            <time class="ym-complaint-date">{{ formatDate(complaint.createdAt) }}</time>
        </header>

        <dl class="ym-complaint-meta">
            <template v-if="!appeal && complaint.reporter">
                <dt>{{ $t('YMModeration.Complaints.From') }}</dt>
                <dd>{{ complaint.reporter }}</dd>
            </template>
            <dt>{{ appeal ? $t('YMModeration.Complaints.Account') : $t('YMModeration.Complaints.Against') }}</dt>
            <dd class="ym-complaint-target">{{ complaint.targetId || '—' }}</dd>
            <template v-if="!appeal">
                <dt>{{ $t('YMModeration.Complaints.Reason') }}</dt>
                <dd>{{ reasonLabel(complaint.reason) }}</dd>
            </template>
        </dl>

        <p v-if="complaint.details" class="ym-complaint-details">{{ complaint.details }}</p>

        <p v-if="complaint.resolution || complaint.resolvedBy" class="ym-complaint-resolution">
            <span v-if="complaint.resolvedBy" class="ym-mod-dim">{{ $t('YMModeration.Complaints.ResolvedBy', { user: complaint.resolvedBy }) }}</span>
            {{ complaint.resolution }}
        </p>

        <slot />
    </li>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import { useT } from '@/i18n'
import { COMPLAINT_REASONS, COMPLAINT_STATUSES, COMPLAINT_TARGETS, Complaint, isAppeal } from '@/ym/moderation'
import { formatDate } from './format'

const props = defineProps<{ complaint: Complaint }>()

const { t } = useT()

const appeal = computed(() => isAppeal(props.complaint))

const kindLabel = computed(() => {
    if (appeal.value) return t('YMModeration.Complaints.AppealKind')
    const type = props.complaint.targetType
    return (COMPLAINT_TARGETS as readonly string[]).includes(type) ? t(`YMModeration.Targets.${type}`) : type
})

// statuses and reasons this client does not know are shown as sent
function statusLabel(status: string): string {
    return (COMPLAINT_STATUSES as readonly string[]).includes(status) ? t(`YMModeration.Statuses.${status}`) : status
}

function reasonLabel(reason: string): string {
    return (COMPLAINT_REASONS as readonly string[]).includes(reason) ? t(`YMModeration.Reasons.${reason}`) : reason || '—'
}
</script>

<style lang="scss" scoped>
.ym-complaint {
    display: grid;
    gap: 0.6rem;
}

.ym-complaint-head {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;
}

.ym-complaint-kind {
    font-weight: 700;
    color: #fff;
}

.ym-complaint-date {
    margin-left: auto;
    color: var(--nx-text-dim);
    font-size: 0.8rem;
}

.ym-complaint-meta {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    gap: 0.25rem 0.75rem;
    margin: 0;
    font-size: 0.88rem;

    dt {
        color: var(--nx-text-dim);
    }

    dd {
        margin: 0;
        overflow-wrap: anywhere;
    }
}

.ym-complaint-target {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.82rem;
}

.ym-complaint-details,
.ym-complaint-resolution {
    margin: 0;
    padding: 0.6rem 0.8rem;
    border-radius: 0.6rem;
    background: rgba(255, 255, 255, 0.04);
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    line-height: 1.4;
}

.ym-complaint-resolution {
    border-left: 3px solid var(--nx-accent);
}

@media (max-width: 640px) {
    .ym-complaint-date {
        margin-left: 0;
        flex-basis: 100%;
    }
}
</style>
