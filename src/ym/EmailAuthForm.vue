<template>
    <form class="email-auth" novalidate @submit.prevent="submit">
        <div v-if="!registrationClosed" class="email-auth-tabs" role="tablist">
            <button
                type="button"
                role="tab"
                :aria-selected="mode === 'login'"
                :class="{ active: mode === 'login' }"
                @click="setMode('login')"
            >
                {{ $t('EmailAuth.LoginTab') }}
            </button>
            <button
                type="button"
                role="tab"
                :aria-selected="mode === 'register'"
                :class="{ active: mode === 'register' }"
                @click="setMode('register')"
            >
                {{ $t('EmailAuth.RegisterTab') }}
            </button>
        </div>

        <p v-else class="closed-note" role="status" data-test="registration-closed">
            {{ $t('EmailAuth.RegistrationClosedNote') }}
        </p>

        <label>
            <span>{{ mode === 'login' ? $t('EmailAuth.EmailOrUsername') : $t('EmailAuth.Email') }}</span>
            <input
                v-model="email"
                :type="mode === 'login' ? 'text' : 'email'"
                autocomplete="username"
                autocapitalize="off"
                spellcheck="false"
                required
            />
        </label>

        <label v-if="mode === 'register'">
            <span>{{ $t('EmailAuth.Username') }}</span>
            <input v-model="username" type="text" autocomplete="nickname" autocapitalize="off" />
        </label>

        <label>
            <span>{{ $t('EmailAuth.Password') }}</span>
            <input
                v-model="password"
                type="password"
                :autocomplete="mode === 'login' ? 'current-password' : 'new-password'"
                required
            />
        </label>

        <label v-if="mode === 'register'">
            <span>{{ $t('EmailAuth.ConfirmPassword') }}</span>
            <input v-model="confirm" type="password" autocomplete="new-password" required />
        </label>

        <p v-if="mode === 'register'" class="hint">
            {{ $t('EmailAuth.PasswordHint', { min: MIN_PASSWORD_LENGTH }) }}
        </p>
        <p v-if="error" class="error" role="alert">{{ $t(`EmailAuth.Errors.${error}`) }}</p>

        <button class="submit" type="submit" :disabled="busy">
            {{ mode === 'login' ? $t('Common.LogIn') : $t('EmailAuth.CreateAccount') }}
        </button>
    </form>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'

import useAuth from '@/stores/auth'
import { EmailAuthError, EmailAuthMode, MIN_PASSWORD_LENGTH, validateEmailAuth } from '@/ym/emailAuth'
import { registrationClosed } from '@/ym/registration'

const props = withDefaults(defineProps<{ initialMode?: EmailAuthMode }>(), { initialMode: 'login' })

const auth = useAuth()

const mode = ref<EmailAuthMode>(registrationClosed.value ? 'login' : props.initialMode)
const email = ref('')
const username = ref('')
const password = ref('')
const confirm = ref('')
const error = ref<EmailAuthError | null>(null)
const busy = ref(false)

function setMode(next: EmailAuthMode) {
    mode.value = next
    error.value = null
}

// the server answered "registration_closed": fall back to the login form,
// the note above the fields explains why
watch(registrationClosed, closed => {
    if (closed && mode.value === 'register') setMode('login')
})

async function submit() {
    const input = { email: email.value, password: password.value, confirm: confirm.value, username: username.value }
    error.value = validateEmailAuth(mode.value, input)
    if (error.value) return

    busy.value = true
    try {
        error.value =
            mode.value === 'login'
                ? await auth.loginWithEmail(input.email, input.password)
                : await auth.register(input.email, input.password, input.username)
    } finally {
        busy.value = false
    }
}
</script>

<style lang="scss">
.email-auth {
    width: min(22rem, 100%);
    margin: 1rem auto 0;
    display: grid;
    gap: 0.75rem;

    .email-auth-tabs {
        display: grid;
        grid-template-columns: 1fr 1fr;
        background: var(--nx-bg-card, #18161e);
        border-radius: 999px;
        padding: 4px;

        button {
            background: none;
            border-radius: 999px;
            height: 2.25rem;
            color: var(--nx-text-dim, #8f8b9c);
            font-weight: 600;

            &.active {
                background: var(--nx-accent, #8c4df2);
                color: var(--nx-white, #fff);
            }
        }
    }

    label {
        display: grid;
        gap: 0.3rem;
        font-size: 0.8rem;
        color: var(--nx-text-dim, #8f8b9c);
    }

    input {
        height: 2.75rem;
        padding: 0 0.9rem;
        border-radius: 0.6rem;
        border: 1px solid var(--nx-line, rgba(255, 255, 255, 0.07));
        background: var(--nx-bg-elev, #141318);
        color: var(--nx-text, #f2f2f5);
        font-size: 1rem;
        outline: none;

        &:focus {
            border-color: var(--nx-accent, #8c4df2);
        }
    }

    .closed-note {
        margin: 0;
        padding: 0.75rem 0.9rem;
        border-radius: 0.75rem;
        background: var(--nx-accent-soft, rgba(140, 77, 242, 0.16));
        color: var(--nx-text, #f2f2f5);
        font-size: 0.85rem;
        line-height: 1.4;
        text-align: center;
    }

    .hint,
    .error {
        margin: 0;
        font-size: 0.8rem;
    }

    .hint {
        color: var(--nx-text-dim, #8f8b9c);
    }

    .error {
        color: var(--nx-danger, #ff6b6b);
    }

    .submit {
        height: 2.9rem;
        border-radius: 999px;
        background: var(--nx-accent, #8c4df2);
        color: var(--nx-white, #fff);
        font-weight: 700;

        &:hover:not(:disabled) {
            background: var(--nx-accent-strong, #9d68f5);
        }

        &:disabled {
            opacity: 0.6;
        }
    }
}
</style>
