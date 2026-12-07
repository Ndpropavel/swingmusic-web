/**
 * Server-side renders of the admin/account UI: who sees what. Network calls
 * are not made here (SSR skips onMounted); the request logic is covered by
 * users.test.ts / notify.test.ts.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Component, createSSRApp, reactive } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

import { User } from '@/interfaces'

// src/test/setup.ts defines `window`, so vue-router takes the browser path and
// touches `history.state` after a navigation
vi.stubGlobal('history', { state: {}, pushState: vi.fn(), replaceState: vi.fn() })

const auth = reactive({
    user: {} as User,
    get is_admin() {
        return (this.user.roles ?? []).includes('admin')
    },
    setUser: vi.fn(),
    register: vi.fn(),
    loginWithEmail: vi.fn(),
})

vi.mock('@/stores/auth', () => ({ default: () => auth }))
vi.mock('@/stores/notification', () => ({ NotifType: {}, useToast: () => ({ showNotification: vi.fn() }) }))
vi.mock('@/stores/modal', () => ({ default: () => ({ showSettingsModal: vi.fn() }) }))
vi.mock('@/stores/search', () => ({ default: () => ({ query: '' }) }))
vi.mock('@/config', () => ({
    paths: { images: { user: '/img/user/' }, api: { auth: { allUsers: '/auth/users' }, notify: { status: '/api/notify/status' } } },
}))
vi.mock('@/ym/PlayerBar.vue', () => ({ default: { render: () => null } }))
vi.mock('@/ym/NowPlayingOverlay.vue', () => ({ default: { render: () => null } }))
vi.mock('@/ym/QueueDrawer.vue', () => ({ default: { render: () => null } }))
vi.mock('vue-boring-avatars', () => ({ default: { render: () => null } }))
// the pages start their requests during setup; answer them without a network
const request = vi.hoisted(() => vi.fn(async () => ({ status: 200, data: { users: [], settings: {}, configured: true } })))
vi.mock('@/requests/useAxios', () => ({ default: request }))

import AppShell from '@/views/ym/AppShell.vue'
import UsersPage from '@/views/ym/UsersPage.vue'
import AccountPage from '@/views/ym/AccountPage.vue'
import EmailAuthForm from '@/ym/EmailAuthForm.vue'
import { clearRegistrationClosed, markRegistrationClosed } from '@/ym/registration'

const admin: User = { id: 1, username: 'root', roles: ['admin'], extra: { email: 'root@x.io' } }
const plain: User = { id: 2, username: 'carol', roles: [], extra: null }

async function render(component: Component, props: Record<string, unknown> = {}) {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: ['Home', 'SearchView', 'YmTracks', 'YmAlbums', 'YmArtists', 'PlaylistList', 'YmDownloads', 'YmUsers', 'YmAccount', 'SettingsView', 'YmBans', 'YmComplaints', 'YmMyComplaints'].map(
            (name, i) => ({ path: i ? `/${name.toLowerCase()}/:page?/:tab?` : '/', name, component: { render: () => null } })
        ),
    })
    const app = createSSRApp(component, props)
    app.use(router)
    app.config.globalProperties.$t = (key: string) => key
    await router.push('/')
    await router.isReady()
    return renderToString(app)
}

beforeEach(() => {
    auth.user = plain
    clearRegistrationClosed()
})

describe('sidebar', () => {
    it('offers "Users" to admins only', async () => {
        auth.user = admin
        expect(await render(AppShell)).toContain('href="/ymusers')

        auth.user = plain
        const html = await render(AppShell)
        expect(html).not.toContain('href="/ymusers')
        // every signed-in, non-guest account has its account page
        expect(html).toContain('data-test="account-link"')
    })

    it('has no account link for the guest', async () => {
        auth.user = { id: 9, username: 'guest', roles: ['guest'] }
        expect(await render(AppShell)).not.toContain('data-test="account-link"')
    })
})

describe('users page', () => {
    it('is closed to non-admins and does not ask the server', async () => {
        request.mockClear()
        const html = await render(UsersPage)
        expect(html).toContain('data-test="users-forbidden"')
        expect(html).not.toContain('data-test="user-create"')
        expect(request).not.toHaveBeenCalled()
    })

    it('waits for the current user instead of flashing "admins only"', async () => {
        auth.user = {} as User
        const html = await render(UsersPage)
        expect(html).not.toContain('users-forbidden')
        expect(html).not.toContain('user-create')
    })

    it('lets admins create users with any of the three roles', async () => {
        auth.user = admin
        const html = await render(UsersPage)
        expect(html).not.toContain('users-forbidden')
        expect(html).toContain('data-test="user-create"')
        for (const role of ['user', 'curator', 'admin']) expect(html).toContain(`value="${role}"`)
        // the list is requested as soon as the admin is known
        expect(request).toHaveBeenCalledWith(expect.objectContaining({ method: 'GET' }))
    })
})

describe('account page', () => {
    it('shows the linked e-mail and, for admins, the notification form', async () => {
        auth.user = admin
        const html = await render(AccountPage)
        expect(html).toContain('root@x.io')
        expect(html).toContain('data-test="notify-block"')
        expect(html).toContain('data-test="smtp-status"')
    })

    it('has no notification form for other users', async () => {
        const html = await render(AccountPage)
        expect(html).toContain('data-test="email-block"')
        expect(html).not.toContain('data-test="notify-block"')
    })
})

describe('sign-up when registration is closed', () => {
    it('hides the sign-up tab and explains why', async () => {
        expect(await render(EmailAuthForm, { initialMode: 'register' })).toContain('role="tablist"')

        markRegistrationClosed()
        const html = await render(EmailAuthForm, { initialMode: 'register' })
        expect(html).not.toContain('role="tablist"')
        expect(html).toContain('data-test="registration-closed"')
        // falls back to the login form
        expect(html).toContain('autocomplete="current-password"')
    })
})
