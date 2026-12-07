<template>
    <div class="ym-page ym-mod-page">
        <header class="ym-page-head">
            <h1>{{ $t('YMModeration.Mine.Title') }}</h1>
            <p class="ym-page-sub">{{ $t('YMModeration.Mine.Subtitle') }}</p>
        </header>

        <p v-if="error" class="ym-mod-error" role="alert">{{ error }}</p>
        <p v-if="loading" class="ym-mod-dim">{{ $t('YMModeration.Loading') }}</p>
        <p v-else-if="!items.length && !error" class="ym-mod-dim" data-test="mine-empty">{{ $t('YMModeration.Mine.Empty') }}</p>

        <ul v-else class="ym-mod-list">
            <ComplaintCard v-for="c in items" :key="c.id" :complaint="c" />
        </ul>
    </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

import useAuth from '@/stores/auth'
import { Complaint, fetchMyComplaints } from '@/ym/moderation'
import ComplaintCard from '@/ym/moderation/ComplaintCard.vue'

const auth = useAuth()

const items = ref<Complaint[]>([])
const loading = ref(false)
const error = ref('')

async function load() {
    loading.value = true
    error.value = ''
    try {
        const res = await fetchMyComplaints()
        if (res.ok) items.value = [...res.data].sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
        else error.value = res.message
    } finally {
        loading.value = false
    }
}

// the current user arrives after the first route renders
watch(
    () => auth.user.id,
    id => {
        if (id) load()
    },
    { immediate: true }
)
</script>

<style lang="scss" scoped>
.ym-mod-page {
    max-width: 52rem;
}
</style>
