<template>
    <div class="ym-page ym-mod-page">
        <header class="ym-page-head">
            <h1>{{ $t('YMModeration.Complaints.Title') }}</h1>
            <p class="ym-page-sub">{{ $t('YMModeration.Complaints.Subtitle') }}</p>
        </header>

        <p v-if="!auth.user.id" class="ym-mod-dim">{{ $t('YMModeration.Loading') }}</p>
        <p v-else-if="!auth.is_admin" class="ym-users-note" role="status" data-test="mod-forbidden">
            {{ $t('YMModeration.AdminsOnly') }}
        </p>

        <template v-else>
            <div class="ym-tabs" role="tablist">
                <button
                    v-for="f in COMPLAINT_FILTERS"
                    :key="f"
                    type="button"
                    role="tab"
                    :aria-selected="filter === f"
                    :class="{ active: filter === f }"
                    :data-test="`tab-${f}`"
                    @click="setFilter(f)"
                >
                    {{ $t(`YMModeration.Complaints.Tabs.${f}`) }}
                </button>
            </div>

            <p v-if="error" class="ym-mod-error" role="alert" data-test="complaints-error">{{ error }}</p>
            <p v-if="loading && !items.length" class="ym-mod-dim">{{ $t('YMModeration.Loading') }}</p>
            <p v-else-if="!items.length && !error" class="ym-mod-dim" data-test="complaints-empty">
                {{ $t(`YMModeration.Complaints.Empty.${filter}`) }}
            </p>

            <ul v-else class="ym-mod-list">
                <ComplaintCard v-for="c in items" :key="c.id" :complaint="c">
                    <div v-if="availableActions(c).length" class="ym-complaint-actions">
                        <button
                            v-for="action in availableActions(c)"
                            :key="action"
                            type="button"
                            class="ym-chip"
                            :class="{ 'ym-chip-danger': action === 'ban', 'ym-chip-brand': action === 'unban' }"
                            :data-test="`action-${action}`"
                            @click="pending = { complaint: c, action }"
                        >
                            {{ $t(`YMModeration.Actions.${action}`) }}
                        </button>
                    </div>
                </ComplaintCard>
            </ul>

            <div v-if="hasMore" class="ym-mod-more">
                <button class="ym-chip" type="button" :disabled="loading" @click="loadMore">
                    {{ loading ? $t('YMModeration.Loading') : $t('YMModeration.LoadMore') }}
                </button>
            </div>
        </template>

        <ResolveDialog :request="pending" @close="pending = null" @resolved="onResolved" />
    </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import { useT } from '@/i18n'
import useAuth from '@/stores/auth'
import { NotifType, useToast } from '@/stores/notification'
import {
    COMPLAINT_FILTERS,
    COMPLAINTS_PAGE_SIZE,
    Complaint,
    ComplaintFilter,
    ResolveRequest,
    availableActions,
    fetchComplaints,
} from '@/ym/moderation'
import ComplaintCard from '@/ym/moderation/ComplaintCard.vue'
import ResolveDialog from '@/ym/moderation/ResolveDialog.vue'

const { t } = useT()
const auth = useAuth()
const toast = useToast()
const route = useRoute()
const router = useRouter()

function filterFromQuery(): ComplaintFilter {
    const value = route.query.status
    return (COMPLAINT_FILTERS as readonly unknown[]).includes(value) ? (value as ComplaintFilter) : 'open'
}

const filter = ref<ComplaintFilter>(filterFromQuery())
const items = ref<Complaint[]>([])
const total = ref<number | null>(null)
const lastPageFull = ref(false)
const loading = ref(false)
const error = ref('')
const pending = ref<ResolveRequest | null>(null)

const hasMore = computed(() => (total.value !== null ? items.value.length < total.value : lastPageFull.value))

// a response for a tab the admin already left is dropped
let generation = 0

async function load(reset: boolean) {
    const current = ++generation
    loading.value = true
    error.value = ''
    if (reset) {
        items.value = []
        total.value = null
    }
    try {
        const res = await fetchComplaints(filter.value, items.value.length)
        if (current !== generation) return
        if (!res.ok) {
            error.value = res.message
            return
        }
        const known = new Set(items.value.map(c => c.id))
        items.value = [...items.value, ...res.data.items.filter(c => !known.has(c.id))]
        total.value = res.data.total
        lastPageFull.value = res.data.items.length >= COMPLAINTS_PAGE_SIZE
    } finally {
        if (current === generation) loading.value = false
    }
}

function loadMore() {
    load(false)
}

function setFilter(next: ComplaintFilter) {
    if (filter.value === next) return
    filter.value = next
    router.replace({ query: { ...route.query, status: next } })
    load(true)
}

function onResolved(id: number, updated: Complaint | null) {
    const action = pending.value?.action
    pending.value = null
    if (action) toast.showNotification(t(`YMModeration.Resolve.Done.${action}`, { id }), NotifType.Success)

    if (filter.value === 'all' && updated) {
        items.value = items.value.map(c => (c.id === id ? updated : c))
    } else if (filter.value === 'all') {
        load(true)
    } else {
        // no longer open / no longer a pending appeal
        items.value = items.value.filter(c => c.id !== id)
        if (total.value !== null) total.value = Math.max(0, total.value - 1)
    }
}

watch(
    () => auth.is_admin,
    isAdmin => {
        if (isAdmin) load(true)
    },
    { immediate: true }
)
</script>

<style lang="scss" scoped>
.ym-mod-page {
    max-width: 60rem;
}

.ym-users-note {
    padding: 1rem 1.25rem;
    border-radius: 1rem;
    background: var(--nx-accent-soft);
}

.ym-complaint-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    justify-content: flex-end;

    .ym-chip {
        height: 2.2rem;
    }
}

.ym-mod-more {
    display: flex;
    justify-content: center;
    margin-top: 1.25rem;
}

@media (max-width: 640px) {
    .ym-complaint-actions .ym-chip {
        flex: 1;
        justify-content: center;
    }
}
</style>
