<template>
    <div class="ym-page ym-users">
        <header class="ym-page-head">
            <h1>{{ $t('YMUsers.Title') }}</h1>
            <p class="ym-page-sub">{{ $t('YMUsers.Subtitle') }}</p>
            <nav v-if="auth.is_admin" class="ym-chips ym-users-links">
                <router-link class="ym-chip" :to="{ name: 'YmBans' }">{{ $t('YMModeration.Bans.Title') }}</router-link>
                <router-link class="ym-chip" :to="{ name: 'YmComplaints' }">{{ $t('YMModeration.Complaints.Title') }}</router-link>
            </nav>
        </header>

        <!-- the current user is fetched after the first route renders -->
        <p v-if="!auth.user.id" class="ym-users-dim">{{ $t('YMUsers.Loading') }}</p>
        <p v-else-if="!auth.is_admin" class="ym-users-note" role="status" data-test="users-forbidden">
            {{ $t('YMUsers.AdminsOnly') }}
        </p>

        <template v-else>
            <section class="ym-users-card">
                <h2>{{ $t('YMUsers.NewUser') }}</h2>
                <form class="ym-users-create" novalidate data-test="user-create" @submit.prevent="create">
                    <label>
                        <span>{{ $t('YMUsers.Username') }}</span>
                        <input v-model="form.username" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" />
                    </label>
                    <label>
                        <span>{{ $t('YMUsers.Password') }}</span>
                        <input
                            v-model="form.password"
                            type="password"
                            autocomplete="new-password"
                            :placeholder="$t('YMUsers.PasswordHint', { min: MIN_PASSWORD_LENGTH })"
                        />
                    </label>
                    <label>
                        <span>{{ $t('YMUsers.ConfirmPassword') }}</span>
                        <input v-model="form.confirm" type="password" autocomplete="new-password" />
                    </label>
                    <label>
                        <span>{{ $t('YMUsers.Role') }}</span>
                        <select v-model="form.role">
                            <option v-for="role in ROLES" :key="role" :value="role">{{ roleLabel(role) }}</option>
                        </select>
                    </label>
                    <button class="ym-chip ym-chip-brand ym-users-submit" type="submit" :disabled="creating">
                        {{ creating ? $t('YMUsers.Creating') : $t('YMUsers.Create') }}
                    </button>
                </form>
                <p v-if="createError" class="ym-users-error" role="alert" data-test="create-error">{{ createError }}</p>
            </section>

            <section class="ym-users-card">
                <div class="ym-users-listhead">
                    <h2>{{ $t('YMUsers.AllUsers') }}</h2>
                    <span class="ym-count">{{ users.length }}</span>
                </div>

                <p v-if="loading" class="ym-users-dim">{{ $t('YMUsers.Loading') }}</p>
                <p v-else-if="listError" class="ym-users-error" role="alert">{{ listError }}</p>
                <p v-else-if="!users.length" class="ym-users-dim">{{ $t('YMUsers.Empty') }}</p>

                <ul v-else class="ym-users-list">
                    <li v-for="user in users" :key="user.id" class="ym-user" data-test="user-row">
                        <div class="ym-user-main">
                            <Avatar :name="user.username" :image="user.image" :size="44" />
                            <div class="ym-user-text">
                                <div class="ym-user-name">
                                    <span class="ym-user-username">{{ user.username }}</span>
                                    <span v-if="isSelf(user)" class="ym-user-badge self">{{ $t('YMUsers.You') }}</span>
                                    <span class="ym-user-badge" :class="primaryRole(user.roles)">
                                        {{ roleLabel(primaryRole(user.roles)) }}
                                    </span>
                                    <span
                                        v-if="banOf(user)"
                                        class="ym-badge banned"
                                        :title="banTitle(banOf(user))"
                                        data-test="banned-badge"
                                    >
                                        {{ $t('YMModeration.Bans.Badge') }}
                                    </span>
                                </div>
                                <div class="ym-user-email">{{ userEmail(user) || $t('YMUsers.NoEmail') }}</div>
                                <div v-if="banOf(user)" class="ym-user-ban">{{ banTitle(banOf(user)) }}</div>
                            </div>
                        </div>

                        <div class="ym-user-actions">
                            <select
                                :value="primaryRole(user.roles)"
                                :disabled="busyId === user.id || isLastAdmin(user, users)"
                                :title="isLastAdmin(user, users) ? $t('YMUsers.LastAdmin') : $t('YMUsers.Role')"
                                :aria-label="$t('YMUsers.Role')"
                                @change="changeRole(user, $event)"
                            >
                                <option v-for="role in ROLES" :key="role" :value="role">{{ roleLabel(role) }}</option>
                            </select>
                            <button class="ym-chip" type="button" :disabled="busyId === user.id" @click="openPanel(user, 'password')">
                                {{ $t('YMUsers.ChangePassword') }}
                            </button>
                            <button
                                v-if="banOf(user)"
                                class="ym-chip"
                                type="button"
                                :disabled="busyId === user.id"
                                data-test="user-unban"
                                @click="unban(user)"
                            >
                                {{ $t('YMModeration.Bans.Unban') }}
                            </button>
                            <button
                                v-else-if="!isSelf(user)"
                                class="ym-chip ym-chip-danger"
                                type="button"
                                :disabled="busyId === user.id || isLastAdmin(user, users)"
                                :title="isLastAdmin(user, users) ? $t('YMUsers.LastAdmin') : ''"
                                data-test="user-ban"
                                @click="banning = user.username"
                            >
                                {{ $t('YMModeration.Bans.Ban') }}
                            </button>
                            <button
                                v-if="!isSelf(user)"
                                class="ym-chip ym-chip-danger"
                                type="button"
                                :disabled="busyId === user.id || isLastAdmin(user, users)"
                                :title="isLastAdmin(user, users) ? $t('YMUsers.LastAdmin') : ''"
                                data-test="user-delete"
                                @click="openPanel(user, 'delete')"
                            >
                                {{ $t('YMUsers.Delete') }}
                            </button>
                        </div>

                        <form
                            v-if="panel?.id === user.id && panel.kind === 'password'"
                            class="ym-user-panel"
                            novalidate
                            @submit.prevent="savePassword(user)"
                        >
                            <input
                                v-model="newPassword"
                                type="password"
                                autocomplete="new-password"
                                :placeholder="$t('YMUsers.NewPassword')"
                                :aria-label="$t('YMUsers.NewPassword')"
                            />
                            <input
                                v-model="newPasswordConfirm"
                                type="password"
                                autocomplete="new-password"
                                :placeholder="$t('YMUsers.ConfirmPassword')"
                                :aria-label="$t('YMUsers.ConfirmPassword')"
                            />
                            <div class="ym-user-panel-buttons">
                                <button class="ym-chip" type="button" @click="closePanel">{{ $t('YMUsers.Cancel') }}</button>
                                <button class="ym-chip ym-chip-brand" type="submit" :disabled="busyId === user.id">
                                    {{ $t('YMUsers.Save') }}
                                </button>
                            </div>
                        </form>

                        <div
                            v-if="panel?.id === user.id && panel.kind === 'delete'"
                            class="ym-user-panel ym-user-confirm"
                            role="alertdialog"
                            data-test="delete-confirm"
                        >
                            <span>{{ $t('YMUsers.ConfirmDelete', { user: user.username }) }}</span>
                            <div class="ym-user-panel-buttons">
                                <button class="ym-chip" type="button" @click="closePanel">{{ $t('YMUsers.Cancel') }}</button>
                                <button
                                    class="ym-chip ym-chip-danger solid"
                                    type="button"
                                    :disabled="busyId === user.id"
                                    @click="remove(user)"
                                >
                                    {{ $t('YMUsers.Delete') }}
                                </button>
                            </div>
                        </div>

                        <p v-if="rowError?.id === user.id" class="ym-users-error" role="alert">{{ rowError.message }}</p>
                    </li>
                </ul>
            </section>
        </template>

        <BanDialog :username="banning" @close="banning = null" @banned="onBanned" />
    </div>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from 'vue'

import Avatar from '@/components/shared/Avatar.vue'
import { User } from '@/interfaces'
import useAuth from '@/stores/auth'
import { NotifType, useToast } from '@/stores/notification'
import { useT } from '@/i18n'
import {
    ROLES,
    Role,
    createUser,
    deleteUser,
    fetchUsers,
    isLastAdmin,
    primaryRole,
    updateUser,
    userEmail,
    validateNewUser,
    validatePassword,
} from '@/ym/users'
import { MIN_PASSWORD_LENGTH } from '@/ym/emailAuth'
import { Ban, fetchBans, unbanUser, userBan } from '@/ym/moderation'
import BanDialog from '@/ym/moderation/BanDialog.vue'
import { formatDate } from '@/ym/moderation/format'

type PanelKind = 'password' | 'delete'

const { t } = useT()
const auth = useAuth()
const toast = useToast()

const users = ref<User[]>([])
const loading = ref(false)
const listError = ref('')

const form = reactive({ username: '', password: '', confirm: '', role: 'user' as Role })
const creating = ref(false)
const createError = ref('')

const panel = ref<{ id: number; kind: PanelKind } | null>(null)
const newPassword = ref('')
const newPasswordConfirm = ref('')
const busyId = ref<number | null>(null)
const rowError = ref<{ id: number; message: string } | null>(null)

// active bans by username: GET /api/admin/users/bans, with `extra.banned` on
// the user as the fallback (e.g. while the bans list fails to load)
const bans = ref<Map<string, Ban>>(new Map())
const banning = ref<string | null>(null)

function banOf(user: User): Ban | null {
    return bans.value.get(user.username) ?? userBan(user)
}

function banTitle(ban: Ban | null): string {
    if (!ban) return ''
    const term = ban.until ? t('YMModeration.Bans.UntilDate', { date: formatDate(ban.until) }) : t('YMModeration.Banned.Forever')
    return ban.reason ? `${term} · ${ban.reason}` : term
}

async function loadBans() {
    const res = await fetchBans()
    // a failure here is not fatal: the badge falls back to extra.banned
    if (res.ok) bans.value = new Map(res.data.map(b => [b.username, b]))
}

async function onBanned(username: string, message: string) {
    banning.value = null
    notify(message || t('YMModeration.Bans.BannedToast', { user: username }))
    await Promise.all([load(), loadBans()])
}

async function unban(user: User) {
    await runForRow(user, async () => {
        const res = await unbanUser(user.username)
        if (!res.ok) return res.message
        const next = new Map(bans.value)
        next.delete(user.username)
        bans.value = next
        if (user.extra && typeof user.extra === 'object') {
            user.extra = { ...user.extra, banned: null }
        }
        notify(res.data || t('YMModeration.Bans.UnbannedToast', { user: user.username }))
        return null
    })
}

function roleLabel(role: Role): string {
    return t(`YMUsers.Roles.${role}`)
}

function isSelf(user: User): boolean {
    return user.id === auth.user.id
}

function notify(message: string) {
    toast.showNotification(message, NotifType.Success)
}

async function load() {
    loading.value = true
    listError.value = ''
    try {
        const res = await fetchUsers()
        if (res.ok) users.value = res.data.users
        else listError.value = res.message
    } finally {
        loading.value = false
    }
}

async function create() {
    const invalid = validateNewUser(form)
    if (invalid) {
        createError.value = t(`YMUsers.Errors.${invalid}`, { min: MIN_PASSWORD_LENGTH })
        return
    }

    creating.value = true
    createError.value = ''
    try {
        const res = await createUser(form)
        if (res.ok) {
            notify(t('YMUsers.Created', { user: res.data.username }))
            Object.assign(form, { username: '', password: '', confirm: '', role: 'user' })
        } else {
            createError.value = res.message
        }
        // also after a partial failure (account created, role not applied)
        await load()
    } finally {
        creating.value = false
    }
}

function openPanel(user: User, kind: PanelKind) {
    rowError.value = null
    newPassword.value = ''
    newPasswordConfirm.value = ''
    panel.value = panel.value?.id === user.id && panel.value.kind === kind ? null : { id: user.id, kind }
}

function closePanel() {
    panel.value = null
}

async function runForRow(user: User, action: () => Promise<string | null>) {
    busyId.value = user.id
    rowError.value = null
    try {
        const error = await action()
        if (error) rowError.value = { id: user.id, message: error }
    } finally {
        busyId.value = null
    }
}

async function changeRole(user: User, event: Event) {
    const select = event.target as HTMLSelectElement
    const role = select.value as Role
    // demoting yourself ends access to this page immediately
    if (isSelf(user) && role !== 'admin' && !window.confirm(t('YMUsers.ConfirmSelfDemote'))) {
        select.value = primaryRole(user.roles)
        return
    }
    await runForRow(user, async () => {
        const res = await updateUser(user.id, user.roles, { role })
        if (!res.ok) {
            // the bound value did not change, so put the old role back by hand
            select.value = primaryRole(user.roles)
            return res.message
        }
        user.roles = Array.isArray(res.data.roles) ? res.data.roles : [role]
        if (isSelf(user)) auth.setUser({ ...auth.user, roles: user.roles })
        notify(t('YMUsers.RoleChanged', { user: user.username, role: roleLabel(role) }))
        return null
    })
}

async function savePassword(user: User) {
    const invalid = validatePassword(newPassword.value, newPasswordConfirm.value)
    if (invalid) {
        rowError.value = { id: user.id, message: t(`YMUsers.Errors.${invalid}`, { min: MIN_PASSWORD_LENGTH }) }
        return
    }

    await runForRow(user, async () => {
        const res = await updateUser(user.id, user.roles, { password: newPassword.value })
        if (!res.ok) return res.message
        closePanel()
        notify(t('YMUsers.PasswordChanged', { user: user.username }))
        return null
    })
}

async function remove(user: User) {
    await runForRow(user, async () => {
        const res = await deleteUser(user.username)
        if (!res.ok) return res.message
        closePanel()
        users.value = users.value.filter(u => u.id !== user.id)
        notify(res.data)
        return null
    })
}

// also covers a reload on this page, where the user arrives after mount
watch(
    () => auth.is_admin,
    isAdmin => {
        if (isAdmin) {
            load()
            loadBans()
        }
    },
    { immediate: true }
)
</script>

<style lang="scss" scoped>
.ym-users {
    max-width: 60rem;
}

.ym-users-card {
    background: var(--nx-bg-card);
    border: 1px solid var(--nx-line);
    border-radius: 1.1rem;
    padding: 1.25rem;
    margin-bottom: 1.5rem;

    h2 {
        font-size: 1.15rem;
        font-weight: 700;
        margin: 0 0 1rem;
        color: #fff;
    }
}

.ym-users-note {
    padding: 1rem 1.25rem;
    border-radius: 1rem;
    background: var(--nx-accent-soft);
    color: var(--nx-text);
}

.ym-users-create {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
    gap: 0.75rem;
    align-items: end;

    label {
        display: grid;
        gap: 0.3rem;
        font-size: 0.8rem;
        color: var(--nx-text-dim);
        min-width: 0;
    }
}

input,
select {
    width: 100%;
    min-width: 0;
    box-sizing: border-box;
    height: 2.6rem;
    padding: 0 0.85rem;
    border-radius: 0.6rem;
    border: 1px solid var(--nx-line);
    background: var(--nx-bg-elev);
    color: var(--nx-text);
    font-size: 0.92rem;
    outline: none;

    &:focus {
        border-color: var(--nx-accent);
        box-shadow: 0 0 0 3px rgba(var(--nx-accent-rgb), 0.22);
    }

    &:disabled {
        opacity: 0.55;
    }
}

.ym-users-submit {
    height: 2.6rem;
    justify-content: center;
}

.ym-users-error {
    color: var(--nx-danger);
    margin: 0.75rem 0 0;
    font-size: 0.88rem;
    overflow-wrap: anywhere;
}

.ym-users-dim {
    color: var(--nx-text-dim);
    margin: 0;
}

.ym-users-listhead {
    display: flex;
    align-items: baseline;
    gap: 0.6rem;

    h2 {
        margin-bottom: 0.75rem;
    }
}

.ym-users-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
}

.ym-user {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 0.5rem 1rem;
    align-items: center;
    padding: 0.85rem 0;
    border-top: 1px solid var(--nx-line);

    &:first-child {
        border-top: none;
    }

    > .ym-user-panel,
    > .ym-users-error {
        grid-column: 1 / -1;
    }
}

.ym-user-main {
    display: flex;
    align-items: center;
    gap: 0.85rem;
    min-width: 0;
}

.ym-user-text {
    min-width: 0;
}

.ym-user-name {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.4rem;
}

.ym-user-username {
    font-weight: 700;
    color: #fff;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    max-width: 100%;
}

.ym-users-links {
    margin: 0.75rem 0 0;
}

.ym-user-ban {
    color: var(--nx-danger);
    font-size: 0.8rem;
    overflow-wrap: anywhere;
}

.ym-user-email {
    color: var(--nx-text-dim);
    font-size: 0.82rem;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ym-user-badge {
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

    &.self {
        background: none;
        border: 1px solid var(--nx-line);
    }
}

.ym-user-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
    justify-content: flex-end;

    select {
        width: auto;
        height: 2.2rem;
    }

    .ym-chip {
        height: 2.2rem;
        padding: 0 0.9rem;
    }
}

.ym-user-panel {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) auto;
    gap: 0.5rem;
    align-items: center;
    padding: 0.75rem;
    border-radius: 0.8rem;
    background: rgba(255, 255, 255, 0.04);
}

.ym-user-confirm {
    grid-template-columns: minmax(0, 1fr) auto;
    color: var(--nx-text);
    overflow-wrap: anywhere;
}

.ym-user-panel-buttons {
    display: flex;
    gap: 0.5rem;
    justify-content: flex-end;
}

@media (max-width: 640px) {
    .ym-users-card {
        padding: 1rem;
    }

    .ym-user {
        grid-template-columns: minmax(0, 1fr);
    }

    .ym-user-actions {
        justify-content: flex-start;

        select {
            flex: 1 1 100%;
            width: 100%;
        }

        .ym-chip {
            flex: 1;
            justify-content: center;
        }
    }

    .ym-user-panel,
    .ym-user-confirm {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
