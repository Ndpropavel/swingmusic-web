<template>
    <div class="ym-page ym-mod-page">
        <header class="ym-page-head">
            <h1>{{ $t('YMModeration.Bans.Title') }}</h1>
            <p class="ym-page-sub">{{ $t('YMModeration.Bans.Subtitle') }}</p>
        </header>

        <p v-if="!auth.user.id" class="ym-mod-dim">{{ $t('YMModeration.Loading') }}</p>
        <p v-else-if="!auth.is_admin" class="ym-users-note" role="status" data-test="mod-forbidden">
            {{ $t('YMModeration.AdminsOnly') }}
        </p>

        <template v-else>
            <p v-if="error" class="ym-mod-error" role="alert">{{ error }}</p>
            <p v-if="loading" class="ym-mod-dim">{{ $t('YMModeration.Loading') }}</p>
            <p v-else-if="!bans.length && !error" class="ym-mod-dim" data-test="bans-empty">{{ $t('YMModeration.Bans.Empty') }}</p>

            <ul v-else class="ym-mod-list">
                <li v-for="ban in bans" :key="ban.username" class="ym-mod-card ym-ban" data-test="ban-row">
                    <div class="ym-ban-main">
                        <div class="ym-ban-name">
                            <strong>{{ ban.username }}</strong>
                            <span class="ym-badge banned">{{ ban.until ? $t('YMModeration.Bans.Temporary') : $t('YMModeration.Banned.Forever') }}</span>
                        </div>
                        <p v-if="ban.reason" class="ym-ban-reason">{{ ban.reason }}</p>
                        <dl class="ym-ban-meta">
                            <dt>{{ $t('YMModeration.Banned.Until') }}</dt>
                            <dd>{{ ban.until ? formatDate(ban.until) : $t('YMModeration.Banned.Forever') }}</dd>
                            <template v-if="ban.by">
                                <dt>{{ $t('YMModeration.Bans.By') }}</dt>
                                <dd>{{ ban.by }}</dd>
                            </template>
                            <template v-if="ban.at">
                                <dt>{{ $t('YMModeration.Bans.At') }}</dt>
                                <dd>{{ formatDate(ban.at) }}</dd>
                            </template>
                        </dl>
                        <p v-if="rowError?.username === ban.username" class="ym-form-error" role="alert">{{ rowError.message }}</p>
                    </div>
                    <button class="ym-chip" type="button" :disabled="busy === ban.username" data-test="ban-unban" @click="unban(ban)">
                        {{ $t('YMModeration.Bans.Unban') }}
                    </button>
                </li>
            </ul>
        </template>
    </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

import { useT } from '@/i18n'
import useAuth from '@/stores/auth'
import { NotifType, useToast } from '@/stores/notification'
import { Ban, fetchBans, unbanUser } from '@/ym/moderation'
import { formatDate } from '@/ym/moderation/format'

const { t } = useT()
const auth = useAuth()
const toast = useToast()

const bans = ref<Ban[]>([])
const loading = ref(false)
const error = ref('')
const busy = ref<string | null>(null)
const rowError = ref<{ username: string; message: string } | null>(null)

async function load() {
    loading.value = true
    error.value = ''
    try {
        const res = await fetchBans()
        if (res.ok) bans.value = res.data
        else error.value = res.message
    } finally {
        loading.value = false
    }
}

async function unban(ban: Ban) {
    busy.value = ban.username
    rowError.value = null
    try {
        const res = await unbanUser(ban.username)
        if (!res.ok) {
            rowError.value = { username: ban.username, message: res.message }
            return
        }
        bans.value = bans.value.filter(b => b.username !== ban.username)
        toast.showNotification(res.data || t('YMModeration.Bans.UnbannedToast', { user: ban.username }), NotifType.Success)
    } finally {
        busy.value = null
    }
}

watch(
    () => auth.is_admin,
    isAdmin => {
        if (isAdmin) load()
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

.ym-ban {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0.75rem 1rem;
    align-items: start;
}

.ym-ban-name {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem;

    strong {
        color: #fff;
        overflow-wrap: anywhere;
    }
}

.ym-ban-reason {
    margin: 0.4rem 0 0;
    overflow-wrap: anywhere;
}

.ym-ban-meta {
    display: grid;
    grid-template-columns: max-content minmax(0, 1fr);
    gap: 0.2rem 0.75rem;
    margin: 0.6rem 0 0;
    font-size: 0.82rem;

    dt {
        color: var(--nx-text-dim);
    }

    dd {
        margin: 0;
    }
}

@media (max-width: 640px) {
    .ym-ban {
        grid-template-columns: minmax(0, 1fr);

        .ym-chip {
            justify-content: center;
        }
    }
}
</style>
