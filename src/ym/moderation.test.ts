/**
 * Bans, complaints and appeals: request shapes and response parsing, with
 * axios mocked and the real useAxios in between.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

vi.mock('axios', () => ({ default: Object.assign(vi.fn(), { defaults: {} }) }))
vi.mock('@/stores/loader', () => ({ default: () => ({ startLoading: vi.fn(), stopLoading: vi.fn() }) }))
const modal = vi.hoisted(() => ({ showLoginModal: vi.fn(), hideModal: vi.fn() }))
vi.mock('@/stores/modal', () => ({ default: () => modal }))
const toast = vi.hoisted(() => ({ showNotification: vi.fn() }))
vi.mock('@/stores/notification', () => ({ NotifType: { Success: 'success', Error: 'error' }, useToast: () => toast }))

import axios from 'axios'
import { User } from '@/interfaces'
import useAuth from '@/stores/auth'
import { banNotice, catchBanned, clearBanNotice, isBannedResponse, toBanNotice, toMillis } from '@/ym/banNotice'
import {
    availableActions,
    banUntil,
    banUser,
    fetchBans,
    fetchComplaints,
    fetchMyComplaints,
    isAppeal,
    isBanActive,
    resolveComplaint,
    sendAppeal,
    sendComplaint,
    toBan,
    toComplaint,
    unbanUser,
    userBan,
    validateAppeal,
    validateComplaint,
    validateReason,
} from '@/ym/moderation'

const http = axios as unknown as ReturnType<typeof vi.fn>

const ok = (data: unknown, status = 200) => Promise.resolve({ status, data })
const err = (status: number, data: unknown) =>
    Promise.reject(Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, data } }))

const call = (n = 0) => http.mock.calls[n][0] as { url: string; method: string; data?: Record<string, unknown> }

const NOW = Date.UTC(2026, 11, 7, 12, 0, 0)
const DAY = 24 * 60 * 60 * 1000

beforeEach(() => {
    setActivePinia(createPinia())
    http.mockReset()
    modal.showLoginModal.mockReset()
    toast.showNotification.mockReset()
    clearBanNotice()
})

describe('ban helpers', () => {
    it('turns a preset into an ISO end date, forever into null', () => {
        expect(banUntil('1d', NOW)).toBe(new Date(NOW + DAY).toISOString())
        expect(banUntil('7d', NOW)).toBe(new Date(NOW + 7 * DAY).toISOString())
        expect(banUntil('30d', NOW)).toBe(new Date(NOW + 30 * DAY).toISOString())
        expect(banUntil('forever', NOW)).toBeNull()
    })

    it('reads unix seconds, milliseconds and ISO strings', () => {
        expect(toMillis(1_700_000_000)).toBe(1_700_000_000_000)
        expect(toMillis(1_700_000_000_000)).toBe(1_700_000_000_000)
        expect(toMillis('1700000000')).toBe(1_700_000_000_000)
        expect(toMillis('2026-12-08T12:00:00Z')).toBe(Date.UTC(2026, 11, 8, 12))
        expect(toMillis(null)).toBeNull()
        expect(toMillis('garbage')).toBeNull()
        expect(toMillis(0)).toBeNull()
    })

    it('parses flat and nested ban records', () => {
        expect(toBan({ username: 'bob', reason: 'spam', until: null, by: 'root', at: 1_700_000_000 })).toEqual({
            username: 'bob',
            reason: 'spam',
            until: null,
            by: 'root',
            at: 1_700_000_000_000,
        })
        expect(toBan({ username: 'eve', banned: { reason: 'abuse', until: '2026-12-08T12:00:00Z' } })).toMatchObject({
            username: 'eve',
            reason: 'abuse',
            until: Date.UTC(2026, 11, 8, 12),
        })
        expect(toBan({ reason: 'x' })).toBeNull()
        expect(toBan('nope')).toBeNull()
    })

    it('treats permanent and future bans as active, expired ones as gone', () => {
        expect(isBanActive({ until: null }, NOW)).toBe(true)
        expect(isBanActive({ until: NOW + 1 }, NOW)).toBe(true)
        expect(isBanActive({ until: NOW - 1 }, NOW)).toBe(false)
        expect(isBanActive(null, NOW)).toBe(false)
    })

    it('reads the ban from user.extra, also when extra is a JSON string', () => {
        const banned: User = { id: 2, username: 'bob', roles: [], extra: { banned: { reason: 'spam', until: null } } }
        expect(userBan(banned, NOW)?.reason).toBe('spam')

        const asString = { username: 'eve', extra: JSON.stringify({ banned: { reason: 'r', until: (NOW + DAY) / 1000 } }) }
        expect(userBan(asString as unknown as User, NOW)?.until).toBe(NOW + DAY)

        const expired: User = { id: 3, username: 'old', roles: [], extra: { banned: { reason: 'r', until: (NOW - DAY) / 1000 } } }
        expect(userBan(expired, NOW)).toBeNull()
        const clean: User = { id: 4, username: 'ok', roles: [], extra: null }
        const lifted: User = { id: 5, username: 'u', roles: [], extra: { banned: null } }
        expect(userBan(clean, NOW)).toBeNull()
        expect(userBan(lifted, NOW)).toBeNull()
    })
})

describe('ban requests', () => {
    it('bans with the reason and an ISO end date', async () => {
        http.mockReturnValueOnce(ok({ msg: 'bob is banned' }))
        const res = await banUser('bob', { reason: '  spam  ', duration: '7d' }, NOW)

        expect(res).toEqual({ ok: true, data: 'bob is banned' })
        expect(call()).toMatchObject({
            url: '/api/admin/users/bob/ban',
            method: 'POST',
            data: { reason: 'spam', until: new Date(NOW + 7 * DAY).toISOString() },
        })
    })

    it('sends until: null for a permanent ban and escapes the username', async () => {
        http.mockReturnValueOnce(ok({}))
        const res = await banUser('a b/c', { reason: 'r', duration: 'forever' }, NOW)
        expect(res).toEqual({ ok: true, data: '' })
        expect(call().url).toBe('/api/admin/users/a%20b%2Fc/ban')
        expect(call().data).toEqual({ reason: 'r', until: null })
    })

    it('passes the server error through verbatim', async () => {
        http.mockReturnValueOnce(err(400, { msg: 'You cannot ban yourself' }))
        expect(await banUser('root', { reason: 'r', duration: '1d' })).toEqual({
            ok: false,
            status: 400,
            message: 'You cannot ban yourself',
        })

        http.mockReturnValueOnce(err(403, { msg: 'Only admins can do that!' }))
        expect(await unbanUser('bob')).toMatchObject({ ok: false, status: 403, message: 'Only admins can do that!' })
        expect(call(1)).toMatchObject({ url: '/api/admin/users/bob/unban', method: 'POST' })
    })

    it('lists active bans from either response shape, dropping expired ones', async () => {
        http.mockReturnValueOnce(
            ok({
                bans: [
                    { username: 'bob', reason: 'spam', until: null },
                    { username: 'old', reason: 'x', until: (NOW - DAY) / 1000 },
                ],
            })
        )
        const res = await fetchBans(NOW)
        expect(call()).toMatchObject({ url: '/api/admin/users/bans', method: 'GET' })
        expect(res.ok && res.data.map(b => b.username)).toEqual(['bob'])

        http.mockReturnValueOnce(ok([{ username: 'eve', banned: { reason: 'r', until: null } }]))
        const bare = await fetchBans(NOW)
        expect(bare.ok && bare.data[0]).toMatchObject({ username: 'eve', reason: 'r' })
    })
})

const rawComplaint = {
    id: 7,
    reporter_id: 3,
    reporter: 'carol',
    target_type: 'user',
    target_id: 'bob',
    reason: 'spam',
    details: 'links everywhere',
    status: 'open',
    created_at: 1_700_000_000,
    updated_at: '2026-12-07T10:00:00Z',
    resolution: null,
    resolved_by: null,
}

describe('complaints', () => {
    it('parses a complaint, falling back to the reporter id', () => {
        expect(toComplaint(rawComplaint)).toEqual({
            id: 7,
            reporter: 'carol',
            targetType: 'user',
            targetId: 'bob',
            reason: 'spam',
            details: 'links everywhere',
            status: 'open',
            createdAt: 1_700_000_000_000,
            updatedAt: Date.UTC(2026, 11, 7, 10),
            resolution: '',
            resolvedBy: '',
        })
        expect(toComplaint({ ...rawComplaint, reporter: undefined })?.reporter).toBe('#3')
        expect(toComplaint({ ...rawComplaint, reporter: { username: 'dan' } })?.reporter).toBe('dan')
        expect(toComplaint({ id: 'x' })).toBeNull()
    })

    it('offers the actions that fit the complaint', () => {
        expect(availableActions({ status: 'open', targetType: 'user', reason: 'spam' })).toEqual(['ban', 'reject', 'dismiss'])
        expect(availableActions({ status: 'open', targetType: 'track', reason: 'copyright' })).toEqual(['reject', 'dismiss'])
        // the server files appeals as {target_type: 'user', reason: 'appeal', status: 'appeal'}
        expect(availableActions({ status: 'appeal', targetType: 'user', reason: 'appeal' })).toEqual(['unban', 'reject', 'dismiss'])
        expect(availableActions({ status: 'resolved', targetType: 'user', reason: 'spam' })).toEqual([])
        expect(availableActions({ status: 'rejected', targetType: 'user', reason: 'appeal' })).toEqual([])
    })

    it('recognises an appeal also after it was decided', () => {
        expect(isAppeal({ status: 'appeal', targetType: 'user', reason: 'appeal' })).toBe(true)
        expect(isAppeal({ status: 'rejected', targetType: 'user', reason: 'appeal' })).toBe(true)
        expect(isAppeal({ status: 'open', targetType: 'user', reason: 'spam' })).toBe(false)
    })

    it('validates the report and the appeal before sending', () => {
        expect(validateComplaint({ target: { type: 'track', id: 'h' }, reason: '', details: '' })).toBe('ReasonRequired')
        expect(validateComplaint({ target: { type: 'track', id: 'h' }, reason: 'other', details: 'x'.repeat(2001) })).toBe(
            'DetailsTooLong'
        )
        expect(validateComplaint({ target: { type: 'track', id: 'h' }, reason: 'spam', details: '' })).toBeNull()
        expect(validateReason('   ')).toBe('ReasonRequired')
        expect(validateReason('x'.repeat(501))).toBe('ReasonTooLong')
        expect(validateAppeal({ login: ' ', reason: 'please' })).toBe('LoginRequired')
        expect(validateAppeal({ login: 'bob', reason: '' })).toBe('ReasonRequired')
        expect(validateAppeal({ login: 'bob', reason: 'please' })).toBeNull()
    })

    it('sends a report; empty details are left out', async () => {
        http.mockReturnValueOnce(ok({ ...rawComplaint, target_type: 'track', target_id: 'abc' }, 201))
        const res = await sendComplaint({ target: { type: 'track', id: 'abc' }, reason: 'copyright', details: '  ' })
        expect(call()).toMatchObject({
            url: '/api/complaints',
            method: 'POST',
            data: { target_type: 'track', target_id: 'abc', reason: 'copyright' },
        })
        expect(call().data).not.toHaveProperty('details')
        expect(res.ok && res.data?.targetId).toBe('abc')

        http.mockReturnValueOnce(ok({ complaint: rawComplaint }, 201))
        const wrapped = await sendComplaint({ target: { type: 'user', id: 'bob' }, reason: 'spam', details: ' why ' })
        expect(call(1).data).toMatchObject({ details: 'why' })
        expect(wrapped.ok && wrapped.data?.id).toBe(7)
    })

    it('shows a duplicate report error as the server says it', async () => {
        http.mockReturnValueOnce(err(409, { msg: 'You already reported this', error: 'duplicate' }))
        const res = await sendComplaint({ target: { type: 'user', id: 'bob' }, reason: 'spam', details: '' })
        expect(res).toEqual({ ok: false, status: 409, message: 'You already reported this' })
    })

    it('lists my complaints', async () => {
        // the server's paged shape
        http.mockReturnValueOnce(ok({ items: [rawComplaint, { ...rawComplaint, id: 8, status: 'resolved' }], total: 2, limit: 500, offset: 0 }))
        const res = await fetchMyComplaints()
        expect(call()).toMatchObject({ url: '/api/complaints/mine?limit=500', method: 'GET' })
        expect(res.ok && res.data.map(c => c.status)).toEqual(['open', 'resolved'])
    })

    it('pages through the admin list with status, limit and offset', async () => {
        http.mockReturnValueOnce(ok({ items: [rawComplaint], total: 51 }))
        const res = await fetchComplaints('appeal', 50)
        expect(call()).toMatchObject({ url: '/api/admin/complaints?status=appeal&limit=50&offset=50', method: 'GET' })
        expect(res).toMatchObject({ ok: true, data: { total: 51 } })
        expect(res.ok && res.data.items[0].id).toBe(7)

        // "all" is no filter at all: the server refuses status=all
        http.mockReturnValueOnce(ok([rawComplaint]))
        expect(await fetchComplaints('all')).toMatchObject({ ok: true, data: { total: null } })
        expect(call(1).url).toBe('/api/admin/complaints?limit=50&offset=0')

        http.mockReturnValueOnce(err(403, { msg: 'Only admins can do that!' }))
        expect(await fetchComplaints('open')).toMatchObject({ ok: false, message: 'Only admins can do that!' })
        expect(call(2).url).toBe('/api/admin/complaints?status=open&limit=50&offset=0')
    })

    it('resolves: ban carries ban_until, the others only the note', async () => {
        // the server answers {complaint, ban?}
        http.mockReturnValueOnce(ok({ complaint: { ...rawComplaint, status: 'resolved', resolution: 'spammer' }, ban: { reason: 'spammer' } }))
        const res = await resolveComplaint(7, { action: 'ban', note: ' spammer ', banDuration: '30d' }, NOW)
        expect(call()).toMatchObject({
            url: '/api/admin/complaints/7/resolve',
            method: 'POST',
            data: { action: 'ban', note: 'spammer', ban_until: new Date(NOW + 30 * DAY).toISOString() },
        })
        expect(res.ok && res.data?.status).toBe('resolved')

        http.mockReturnValueOnce(ok({ msg: 'ok' }))
        await resolveComplaint(8, { action: 'ban' }, NOW)
        expect(call(1).data).toEqual({ action: 'ban', ban_until: null })

        http.mockReturnValueOnce(ok({ msg: 'ok' }))
        const dismissed = await resolveComplaint(9, { action: 'dismiss', note: '', banDuration: '1d' })
        expect(call(2).data).toEqual({ action: 'dismiss' })
        // no complaint in the body: the page reloads instead
        expect(dismissed).toEqual({ ok: true, data: null })

        http.mockReturnValueOnce(err(409, { msg: 'Complaint is already closed', error: 'already_closed' }))
        expect(await resolveComplaint(7, { action: 'unban' })).toMatchObject({ ok: false, message: 'Complaint is already closed' })
    })

    it('sends an appeal by username or e-mail and accepts 202', async () => {
        http.mockReturnValueOnce(ok({ msg: 'If this account is banned, the appeal has been submitted', status: 'accepted' }, 202))
        expect(await sendAppeal({ login: ' bob ', reason: ' sorry ' })).toEqual({ ok: true, data: null })
        expect(call()).toMatchObject({ url: '/api/complaints/appeal', method: 'POST' })
        expect(call().data).toEqual({ username: 'bob', reason: 'sorry' })

        http.mockReturnValueOnce(ok({}, 202))
        await sendAppeal({ login: 'bob@x.io', reason: 'sorry' })
        expect(call(1).data).toEqual({ email: 'bob@x.io', reason: 'sorry' })

        http.mockReturnValueOnce(err(429, { msg: 'Too many requests, try again later', error: 'throttled' }))
        expect(await sendAppeal({ login: 'bob', reason: 'x' })).toMatchObject({
            ok: false,
            status: 429,
            message: 'Too many requests, try again later',
        })
    })
})

describe('banned login', () => {
    it('recognises only 403 + error "banned"', () => {
        expect(isBannedResponse({ status: 403, data: { error: 'banned', msg: 'x' } })).toBe(true)
        expect(isBannedResponse({ status: 403, data: { msg: 'Only admins' } })).toBe(false)
        expect(isBannedResponse({ status: 401, data: { error: 'banned' } })).toBe(false)
        expect(toBanNotice({ msg: 'Banned until …: spam', reason: 'spam', until: 1_700_000_000 }, 'bob')).toEqual({
            message: 'Banned until …: spam',
            reason: 'spam',
            until: 1_700_000_000_000,
            login: 'bob',
        })
        expect(toBanNotice({ msg: 'm', ban: { reason: 'nested', until: null } })).toMatchObject({ reason: 'nested', until: null })
        expect(catchBanned({ status: 400, data: {} })).toBe(false)
        expect(banNotice.value).toBeNull()
    })

    it('username login: shows the notice instead of a toast', async () => {
        // the body lib/bans.py banned_response() builds
        http.mockReturnValueOnce(
            err(403, {
                msg: 'Account is banned permanently: spam',
                error: 'banned',
                reason: 'spam',
                until: null,
                until_ts: null,
                permanent: true,
                by: 'root',
                at: '2026-12-07T10:00:00Z',
                at_ts: 1796637600,
            })
        )
        await useAuth().login('bob', 'secret123')

        expect(banNotice.value).toEqual({
            message: 'Account is banned permanently: spam',
            reason: 'spam',
            until: null,
            login: 'bob',
        })
        expect(toast.showNotification).not.toHaveBeenCalled()
        // the login modal is already open: useAxios must not re-open it
        expect(modal.showLoginModal).not.toHaveBeenCalled()
    })

    it('e-mail login: returns "Banned" and keeps what was typed for the appeal', async () => {
        http.mockReturnValueOnce(
            err(403, { error: 'banned', msg: 'Account is banned until 2026-12-10T00:00:00Z', reason: '', until: '2026-12-10T00:00:00Z' })
        )
        expect(await useAuth().loginWithEmail(' bob@x.io ', 'secret123')).toBe('Banned')
        expect(banNotice.value).toMatchObject({
            login: 'bob@x.io',
            message: 'Account is banned until 2026-12-10T00:00:00Z',
            until: Date.UTC(2026, 11, 10),
        })
    })

    it('other 403s on login stay ordinary errors', async () => {
        http.mockReturnValueOnce(err(403, { msg: 'Nope' }))
        await useAuth().login('bob', 'x')
        expect(banNotice.value).toBeNull()
        expect(toast.showNotification).toHaveBeenCalledWith('Nope', 'error')
    })

    it('a banned session on any other request opens the login modal with the notice', async () => {
        http.mockReturnValueOnce(err(403, { error: 'banned', msg: 'Your account is banned' }))
        await fetchMyComplaints()
        expect(banNotice.value?.message).toBe('Your account is banned')
        expect(modal.showLoginModal).toHaveBeenCalledTimes(1)
    })
})
