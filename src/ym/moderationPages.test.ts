/**
 * Server-side renders of the moderation UI: who sees what, and what the
 * dialogs contain. Dialogs are teleported to <body>, so their markup is read
 * from the SSR context's `teleports`.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Component, createSSRApp, reactive } from 'vue'
import { SSRContext, renderToString } from 'vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'

import { User } from '@/interfaces'

vi.stubGlobal('history', { state: {}, pushState: vi.fn(), replaceState: vi.fn() })

const auth = reactive({
    user: {} as User,
    get is_admin() {
        return (this.user.roles ?? []).includes('admin')
    },
    setUser: vi.fn(),
    login: vi.fn(),
    loginWithEmail: vi.fn(),
    register: vi.fn(),
})

vi.mock('@/stores/auth', () => ({ default: () => auth }))
vi.mock('@/stores/notification', () => ({ NotifType: {}, useToast: () => ({ showNotification: vi.fn() }) }))
vi.mock('@/stores/modal', () => ({ default: () => ({ showSettingsModal: vi.fn(), showLoginModal: vi.fn() }) }))
vi.mock('@/stores/search', () => ({ default: () => ({ query: '' }) }))
vi.mock('@/config', () => ({
    paths: { images: { user: '/img/user/' }, api: { auth: { allUsers: '/auth/users' }, notify: { status: '/api/notify/status' } } },
}))
vi.mock('@/requests/auth', () => ({ getAllUsers: vi.fn(async () => ({ users: [] })) }))
vi.mock('@/ym/PlayerBar.vue', () => ({ default: { render: () => null } }))
vi.mock('@/ym/NowPlayingOverlay.vue', () => ({ default: { render: () => null } }))
vi.mock('@/ym/QueueDrawer.vue', () => ({ default: { render: () => null } }))
vi.mock('vue-boring-avatars', () => ({ default: { render: () => null } }))
vi.mock('@/components/Logo.vue', () => ({ default: { render: () => null } }))
vi.mock('@/components/shared/Input.vue', () => ({ default: { render: () => null } }))
vi.mock('@/components/shared/LoginUserCard.vue', () => ({ default: { render: () => null } }))
const request = vi.hoisted(() => vi.fn(async () => ({ status: 200, data: { users: [], settings: {}, bans: [], complaints: [] } })))
vi.mock('@/requests/useAxios', () => ({ default: request }))

import AppShell from '@/views/ym/AppShell.vue'
import BansPage from '@/views/ym/BansPage.vue'
import ComplaintsPage from '@/views/ym/ComplaintsPage.vue'
import MyComplaintsPage from '@/views/ym/MyComplaintsPage.vue'
import AuthLogin from '@/components/modals/AuthLogin.vue'
import ComplaintCard from '@/ym/moderation/ComplaintCard.vue'
import BanDialog from '@/ym/moderation/BanDialog.vue'
import ReportDialog from '@/ym/moderation/ReportDialog.vue'
import ResolveDialog from '@/ym/moderation/ResolveDialog.vue'
import BannedNotice from '@/ym/moderation/BannedNotice.vue'
import AppealDialog from '@/ym/moderation/AppealDialog.vue'
import { closeReport, openReport } from '@/ym/moderation/reportTarget'
import { banNotice, clearBanNotice } from '@/ym/banNotice'
import { Complaint } from '@/ym/moderation'

const admin: User = { id: 1, username: 'root', roles: ['admin'] }
const plain: User = { id: 2, username: 'carol', roles: [] }

const ROUTES = ['Home', 'SearchView', 'YmTracks', 'YmAlbums', 'YmArtists', 'PlaylistList', 'YmDownloads', 'YmUsers', 'YmAccount', 'SettingsView', 'YmBans', 'YmComplaints', 'YmMyComplaints']

/** Renders `component`; returns the page markup and everything teleported to <body>. */
async function render(component: Component, props: Record<string, unknown> = {}) {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: ROUTES.map((name, i) => ({ path: i ? `/${name.toLowerCase()}/:page?/:tab?` : '/', name, component: { render: () => null } })),
    })
    const app = createSSRApp(component, props)
    app.use(router)
    // the key (plus its parameters) instead of the text: assertions stay locale-independent
    const translate = (key: string, params?: Record<string, unknown>) => (params ? `${key}${JSON.stringify(params)}` : key)
    Object.assign(app.config.globalProperties, { $t: translate })
    app.directive('auto-animate', {})
    await router.push('/')
    await router.isReady()
    const ctx: SSRContext = {}
    const html = await renderToString(app, ctx)
    const teleports = (ctx.teleports as Record<string, string> | undefined)?.body ?? ''
    return { html, teleports }
}

const complaint = (over: Partial<Complaint> = {}): Complaint => ({
    id: 7,
    reporter: 'carol',
    targetType: 'user',
    targetId: 'bob',
    reason: 'spam',
    details: 'links everywhere',
    status: 'open',
    createdAt: Date.UTC(2026, 11, 7, 10),
    updatedAt: null,
    resolution: '',
    resolvedBy: '',
    ...over,
})

beforeEach(() => {
    auth.user = plain
    request.mockClear()
    clearBanNotice()
    closeReport()
})

describe('sidebar', () => {
    it('shows Complaints and Bans to admins only', async () => {
        auth.user = admin
        const { html } = await render(AppShell)
        expect(html).toContain('href="/ymcomplaints')
        expect(html).toContain('href="/ymbans')

        auth.user = plain
        const other = await render(AppShell)
        expect(other.html).not.toContain('href="/ymcomplaints')
        expect(other.html).not.toContain('href="/ymbans')
    })
})

describe('admin pages', () => {
    it('are closed to non-admins and ask the server nothing', async () => {
        for (const page of [BansPage, ComplaintsPage]) {
            const { html } = await render(page)
            expect(html).toContain('data-test="mod-forbidden"')
        }
        expect(request).not.toHaveBeenCalled()
    })

    it('complaints: three tabs, the open ones are requested first', async () => {
        auth.user = admin
        const { html } = await render(ComplaintsPage)
        for (const tab of ['open', 'appeal', 'all']) expect(html).toContain(`data-test="tab-${tab}"`)
        expect(html).toMatch(/class="active"[^>]*data-test="tab-open"/)
        expect(request).toHaveBeenCalledWith(
            expect.objectContaining({ url: '/api/admin/complaints?status=open&limit=50&offset=0', method: 'GET' })
        )
    })

    it('bans: the list of active bans is requested', async () => {
        auth.user = admin
        await render(BansPage)
        expect(request).toHaveBeenCalledWith(expect.objectContaining({ url: '/api/admin/users/bans', method: 'GET' }))
    })

    it('my reports: loaded for any signed-in user', async () => {
        await render(MyComplaintsPage)
        expect(request).toHaveBeenCalledWith(expect.objectContaining({ url: '/api/complaints/mine?limit=500', method: 'GET' }))
    })
})

describe('complaint card', () => {
    it('shows who, about whom, why and when', async () => {
        const { html } = await render(ComplaintCard, { complaint: complaint() })
        expect(html).toContain('carol')
        expect(html).toContain('bob')
        // labels computed in script go through the real en_US messages
        expect(html).toContain('>Spam<')
        expect(html).toContain('links everywhere')
        expect(html).toContain('>Open<')
        expect(html).toContain('>User<')
        expect(html).toContain('2026')
    })

    it('marks appeals and shows unknown values as sent', async () => {
        const { html } = await render(ComplaintCard, {
            // as the server files it: reason "appeal", the appellant's text in details
            complaint: complaint({ status: 'appeal', targetType: 'user', reason: 'appeal', details: 'I did nothing wrong', reporter: 'bob' }),
        })
        expect(html).toContain('Ban appeal')
        expect(html).toContain('I did nothing wrong')
        expect(html).not.toContain('YMModeration.Complaints.From')
        expect(html).not.toContain('YMModeration.Complaints.Reason')

        const odd = await render(ComplaintCard, { complaint: complaint({ status: 'escalated', targetType: 'playlist' }) })
        expect(odd.html).toContain('escalated')
        expect(odd.html).toContain('playlist')
    })

    it('shows the decision of a resolved complaint', async () => {
        const { html } = await render(ComplaintCard, {
            complaint: complaint({ status: 'resolved', resolution: 'banned for a week', resolvedBy: 'root' }),
        })
        expect(html).toContain('banned for a week')
        expect(html).toMatch(/YMModeration.Complaints.ResolvedBy.*root/)
        expect(html).toContain('>Resolved<')
    })
})

describe('dialogs', () => {
    it('ban dialog: reason and the four durations', async () => {
        const closed = await render(BanDialog, { username: null })
        expect(closed.teleports).not.toContain('data-test="ban-dialog"')

        const { teleports } = await render(BanDialog, { username: 'bob' })
        expect(teleports).toContain('data-test="ban-dialog"')
        expect(teleports).toContain('textarea')
        for (const d of ['1d', '7d', '30d', 'forever']) expect(teleports).toContain(`YMModeration.Durations.${d}`)
    })

    it('resolve dialog: durations only for a ban', async () => {
        const ban = await render(ResolveDialog, { request: { complaint: complaint(), action: 'ban' } })
        expect(ban.teleports).toContain('YMModeration.Durations.forever')

        const reject = await render(ResolveDialog, { request: { complaint: complaint(), action: 'reject' } })
        expect(reject.teleports).toContain('data-test="resolve-dialog"')
        expect(reject.teleports).not.toContain('YMModeration.Durations')
    })

    it('report dialog: opens for the chosen target with every reason', async () => {
        expect((await render(ReportDialog)).teleports).not.toContain('data-test="report-dialog"')

        openReport({ type: 'track', id: 'abc123', label: 'Song — Artist' })
        const { teleports } = await render(ReportDialog)
        expect(teleports).toContain('Song — Artist')
        expect(teleports).toContain('YMModeration.Targets.track')
        for (const r of ['spam', 'abuse', 'harassment', 'copyright', 'inappropriate', 'impersonation', 'other']) expect(teleports).toContain(`YMModeration.Reasons.${r}`)
    })

    it('appeal dialog: login pre-filled', async () => {
        const { teleports } = await render(AppealDialog, { open: true, initialLogin: 'bob@x.io' })
        expect(teleports).toContain('value="bob@x.io"')
        expect(teleports).toContain('YMModeration.Appeal.Submit')
    })
})

describe('login screen', () => {
    it('banned notice: the server message, the term and the appeal button', async () => {
        const notice = { message: 'Your account is banned: spam', reason: 'spam', until: null, login: 'bob' }
        const { html } = await render(BannedNotice, { notice })
        expect(html).toContain('Your account is banned: spam')
        expect(html).toContain('YMModeration.Banned.Forever')
        expect(html).toContain('data-test="appeal-open"')
        // the reason is already part of the message: not repeated
        expect(html).not.toContain('YMModeration.Banned.Reason')

        const separate = await render(BannedNotice, { notice: { ...notice, message: 'Banned', until: Date.UTC(2026, 11, 10) } })
        expect(separate.html).toContain('YMModeration.Banned.Reason')
        expect(separate.html).not.toContain('YMModeration.Banned.Forever')
    })

    it('the login modal swaps in the notice after a "banned" answer', async () => {
        expect((await render(AuthLogin)).html).not.toContain('data-test="banned-notice"')

        banNotice.value = { message: 'Your account is banned', reason: '', until: null, login: 'bob' }
        const { html } = await render(AuthLogin)
        expect(html).toContain('data-test="banned-notice"')
        expect(html).toContain('Your account is banned')
    })
})
