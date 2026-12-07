<template>
    <div class="ym-page ym-account">
        <header class="ym-page-head">
            <h1>{{ $t('YMAccount.Title') }}</h1>
        </header>

        <section class="ym-account-card ym-account-profile">
            <Avatar :name="auth.user.username || '?'" :image="auth.user.image" :size="64" />
            <div class="ym-account-who">
                <div class="ym-account-name">{{ auth.user.username }}</div>
                <span class="ym-account-role" :class="role">{{ $t(`YMUsers.Roles.${role}`) }}</span>
            </div>
            <div class="ym-account-links">
                <router-link class="ym-chip" :to="{ name: 'YmMyComplaints' }" data-test="my-complaints-link">
                    {{ $t('YMAccount.MyComplaints') }}
                </router-link>
                <router-link v-if="auth.is_admin" class="ym-chip" :to="{ name: 'YmUsers' }">
                    {{ $t('YMNav.Users') }}
                </router-link>
            </div>
        </section>

        <section class="ym-account-card" data-test="email-block">
            <h2>{{ $t('YMAccount.Email.Title') }}</h2>
            <div class="ym-account-email">
                <span v-if="email" class="ym-account-email-value">{{ email }}</span>
                <span v-else class="ym-account-dim">{{ $t('YMAccount.Email.None') }}</span>
            </div>
            <p class="ym-account-hint">{{ $t('YMAccount.Email.ReadOnlyHint') }}</p>
        </section>

        <section v-if="auth.is_admin" class="ym-account-card" data-test="notify-block">
            <div class="ym-account-cardhead">
                <h2>{{ $t('YMAccount.Notify.Title') }}</h2>
                <span class="ym-account-status" :class="statusClass" data-test="smtp-status">{{ statusLabel }}</span>
            </div>

            <p v-if="configured === false" class="ym-account-warn" role="status">
                {{ $t('YMAccount.Notify.Errors.NotConfigured') }}
            </p>

            <form class="ym-account-notify" novalidate @submit.prevent="send">
                <label>
                    <span>{{ $t('YMAccount.Notify.To') }}</span>
                    <input
                        v-model="draft.to"
                        type="text"
                        inputmode="email"
                        autocomplete="off"
                        autocapitalize="off"
                        spellcheck="false"
                        :placeholder="email ? $t('YMAccount.Notify.ToSelf', { email }) : $t('YMAccount.Notify.ToPlaceholder')"
                    />
                </label>
                <label>
                    <span>{{ $t('YMAccount.Notify.Subject') }}</span>
                    <input v-model="draft.subject" type="text" :maxlength="MAX_SUBJECT_LENGTH" />
                </label>
                <label>
                    <span>{{ $t('YMAccount.Notify.Message') }}</span>
                    <textarea v-model="draft.message" rows="6" :maxlength="MAX_MESSAGE_LENGTH"></textarea>
                </label>
                <div class="ym-account-actions">
                    <button class="ym-chip ym-chip-brand" type="submit" :disabled="sending || configured === false">
                        {{ sending ? $t('YMAccount.Notify.Sending') : $t('YMAccount.Notify.Send') }}
                    </button>
                </div>
            </form>

            <p v-if="error" class="ym-account-error" role="alert" data-test="notify-error">{{ error }}</p>
            <p v-if="sentTo" class="ym-account-ok" role="status">{{ sentTo }}</p>
        </section>
    </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'

import Avatar from '@/components/shared/Avatar.vue'
import useAuth from '@/stores/auth'
import { useT } from '@/i18n'
import {
    MAX_MESSAGE_LENGTH,
    MAX_RECIPIENTS,
    MAX_SUBJECT_LENGTH,
    NotifyError,
    getNotifyStatus,
    sendNotification,
} from '@/ym/notify'
import { primaryRole, userEmail } from '@/ym/users'

const { t } = useT()
const auth = useAuth()

const role = computed(() => primaryRole(auth.user.roles))
const email = computed(() => userEmail(auth.user))

/** null = unknown (status request failed) */
const configured = ref<boolean | null>(null)
const draft = reactive({ to: '', subject: '', message: '' })
const sending = ref(false)
const error = ref('')
const sentTo = ref('')

const statusClass = computed(() => (configured.value === null ? 'unknown' : configured.value ? 'on' : 'off'))
const statusLabel = computed(() => t(`YMAccount.Notify.Status.${statusClass.value}`))

function errorText(err: NotifyError): string {
    if (err.key === 'Server') return err.detail || t('YMAccount.Notify.Errors.Generic')
    return t(`YMAccount.Notify.Errors.${err.key}`, { email: err.detail ?? '', max: MAX_RECIPIENTS })
}

async function send() {
    error.value = ''
    sentTo.value = ''
    sending.value = true
    try {
        const res = await sendNotification(draft)
        if (!res.ok) {
            if (res.error.key === 'NotConfigured') configured.value = false
            error.value = errorText(res.error)
            return
        }
        sentTo.value = t('YMAccount.Notify.Sent', { to: res.data.recipients.join(', ') })
        draft.subject = ''
        draft.message = ''
    } finally {
        sending.value = false
    }
}

async function loadStatus() {
    const status = await getNotifyStatus()
    configured.value = status ? status.configured : null
}

// the user may arrive after mount (reload on this page)
watch(
    () => auth.is_admin,
    isAdmin => {
        if (isAdmin) loadStatus()
    },
    { immediate: true }
)
</script>

<style lang="scss" scoped>
.ym-account {
    max-width: 46rem;
}

.ym-account-card {
    background: var(--nx-bg-card);
    border: 1px solid var(--nx-line);
    border-radius: 1.1rem;
    padding: 1.25rem;
    margin-bottom: 1.25rem;

    h2 {
        font-size: 1.1rem;
        font-weight: 700;
        margin: 0 0 0.75rem;
        color: #fff;
    }
}

.ym-account-profile {
    display: flex;
    align-items: center;
    gap: 1rem;
    flex-wrap: wrap;
}

.ym-account-who {
    flex: 1;
    min-width: 0;
    display: grid;
    gap: 0.35rem;
    justify-items: start;
}

.ym-account-name {
    font-size: 1.25rem;
    font-weight: 800;
    color: #fff;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ym-account-role {
    font-size: 0.68rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    padding: 0.15rem 0.5rem;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    color: #c9c6d2;

    &.admin {
        background: rgba(var(--nx-accent-rgb), 0.2);
        color: var(--nx-accent-strong);
    }

    &.curator {
        background: rgba(94, 247, 132, 0.12);
        color: var(--nx-ok);
    }
}

.ym-account-profile .ym-chip {
    text-decoration: none;
}

.ym-account-links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
}

.ym-account-email-value {
    font-weight: 600;
    color: var(--nx-text);
    overflow-wrap: anywhere;
}

.ym-account-dim,
.ym-account-hint {
    color: var(--nx-text-dim);
}

.ym-account-hint {
    margin: 0.5rem 0 0;
    font-size: 0.82rem;
    line-height: 1.45;
}

.ym-account-cardhead {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 0.75rem;
    flex-wrap: wrap;
    margin-bottom: 0.75rem;

    h2 {
        margin: 0;
    }
}

.ym-account-status {
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    padding: 0.2rem 0.55rem;
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.08);
    color: var(--nx-text-dim);

    &.on {
        background: rgba(94, 247, 132, 0.14);
        color: var(--nx-ok);
    }

    &.off {
        background: rgba(255, 107, 107, 0.14);
        color: var(--nx-danger);
    }
}

.ym-account-warn {
    margin: 0 0 1rem;
    padding: 0.75rem 0.9rem;
    border-radius: 0.75rem;
    background: rgba(255, 107, 107, 0.1);
    color: #ffb3b3;
    font-size: 0.88rem;
}

.ym-account-notify {
    display: grid;
    gap: 0.75rem;

    label {
        display: grid;
        gap: 0.3rem;
        font-size: 0.8rem;
        color: var(--nx-text-dim);
        min-width: 0;
    }

    input,
    textarea {
        width: 100%;
        min-width: 0;
        box-sizing: border-box;
        border-radius: 0.6rem;
        border: 1px solid var(--nx-line);
        background: var(--nx-bg-elev);
        color: var(--nx-text);
        font-size: 0.92rem;
        font-family: inherit;
        outline: none;

        &:focus {
            border-color: var(--nx-accent);
            box-shadow: 0 0 0 3px rgba(var(--nx-accent-rgb), 0.22);
        }
    }

    input {
        height: 2.6rem;
        padding: 0 0.85rem;
    }

    textarea {
        padding: 0.7rem 0.85rem;
        resize: vertical;
        min-height: 7rem;
    }
}

.ym-account-actions {
    display: flex;
    justify-content: flex-end;

    .ym-chip {
        height: 2.6rem;
        padding: 0 1.4rem;
    }
}

.ym-account-error,
.ym-account-ok {
    margin: 0.75rem 0 0;
    font-size: 0.88rem;
    overflow-wrap: anywhere;
}

.ym-account-error {
    color: var(--nx-danger);
}

.ym-account-ok {
    color: var(--nx-ok);
}

@media (max-width: 640px) {
    .ym-account-card {
        padding: 1rem;
    }

    .ym-account-actions .ym-chip {
        width: 100%;
        justify-content: center;
    }
}
</style>
