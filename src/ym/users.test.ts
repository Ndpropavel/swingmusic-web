import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

// a callable axios with the `defaults` object config.ts writes the base URL to
vi.mock('axios', () => ({ default: Object.assign(vi.fn(), { defaults: {} }) }))
// useAxios is real; only its UI side effects (spinner, login modal on 401) are stubbed
vi.mock('@/stores/loader', () => ({ default: () => ({ startLoading: vi.fn(), stopLoading: vi.fn() }) }))
vi.mock('@/stores/modal', () => ({ default: () => ({ showLoginModal: vi.fn(), hideModal: vi.fn() }) }))

import axios from 'axios'
import { User } from '@/interfaces'
import {
    createUser,
    deleteUser,
    fetchUsers,
    isLastAdmin,
    primaryRole,
    rolesWith,
    validatePassword,
    serverMessage,
    updateUser,
    userEmail,
    validateNewUser,
} from '@/ym/users'

const http = axios as unknown as ReturnType<typeof vi.fn>

const ok = (data: unknown, status = 200) => Promise.resolve({ status, data })
/** how axios rejects for a non-2xx answer */
const err = (status: number, data: unknown) =>
    Promise.reject(Object.assign(new Error(`Request failed with status code ${status}`), { response: { status, data } }))

const user = (over: Partial<User>): User => ({ id: 1, username: 'alice', image: null, roles: [], ...over })

/** the request axios was called with (n-th call) */
const call = (n = 0) => http.mock.calls[n][0] as { url: string; method: string; data: Record<string, unknown> }

beforeEach(() => {
    setActivePinia(createPinia())
    http.mockReset()
})

describe('role helpers', () => {
    it('shows one role per account, empty roles meaning a plain user', () => {
        expect(primaryRole([])).toBe('user')
        expect(primaryRole(undefined)).toBe('user')
        expect(primaryRole(['user'])).toBe('user')
        expect(primaryRole(['curator'])).toBe('curator')
        expect(primaryRole(['curator', 'admin'])).toBe('admin')
    })

    it('replaces the managed role and keeps unknown ones', () => {
        expect(rolesWith(['admin'], 'user')).toEqual(['user'])
        expect(rolesWith(['curator', 'beta'], 'admin')).toEqual(['beta', 'admin'])
        expect(rolesWith(null, 'curator')).toEqual(['curator'])
    })

    it('protects the last admin like the server does', () => {
        const admin = user({ id: 1, roles: ['admin'] })
        const other = user({ id: 2, username: 'bob', roles: ['user'] })
        expect(isLastAdmin(admin, [admin, other])).toBe(true)
        expect(isLastAdmin(other, [admin, other])).toBe(false)
        expect(isLastAdmin(admin, [admin, user({ id: 3, roles: ['admin'] })])).toBe(false)
    })

    it('reads the e-mail from user.extra', () => {
        expect(userEmail(user({ extra: { email: 'a@x.io' } }))).toBe('a@x.io')
        expect(userEmail(user({ extra: null }))).toBe('')
        expect(userEmail(user({}))).toBe('')
    })

    it('validates the new-user form', () => {
        const input = { username: 'bob', password: 'longenough', confirm: 'longenough', role: 'user' as const }
        expect(validateNewUser(input)).toBeNull()
        expect(validateNewUser({ ...input, password: 'short', confirm: 'short' })).toBe('WeakPassword')
        expect(validateNewUser({ ...input, password: 'x'.repeat(257), confirm: 'x'.repeat(257) })).toBe('WeakPassword')
        expect(validateNewUser({ ...input, username: '  ' })).toBe('UsernameRequired')
        expect(validateNewUser({ ...input, username: ' Guest ' })).toBe('UsernameReserved')
        expect(validateNewUser({ ...input, password: '', confirm: '' })).toBe('PasswordRequired')
        expect(validateNewUser({ ...input, confirm: 'other' })).toBe('PasswordMismatch')
    })

    it('checks a password change like the server (8-256, confirmed)', () => {
        expect(validatePassword('', '')).toBe('PasswordRequired')
        expect(validatePassword('1234567', '1234567')).toBe('WeakPassword')
        expect(validatePassword('12345678', '1234567x')).toBe('PasswordMismatch')
        expect(validatePassword('12345678', '12345678')).toBeNull()
    })

    it('passes server messages through verbatim', () => {
        expect(serverMessage({ status: 400, data: { msg: 'Cannot remove the only admin' } })).toBe(
            'Cannot remove the only admin'
        )
        expect(serverMessage({ status: 403, data: { error: 'forbidden' } })).toBe('forbidden')
        expect(serverMessage({ status: 500, data: undefined })).toBe('HTTP 500')
        expect(serverMessage({ status: 0, error: 'Network Error' })).toBe('Network Error')
    })
})

describe('users API', () => {
    it('lists users for admins without the guest account', async () => {
        http.mockReturnValueOnce(
            ok({
                settings: { enableGuest: true, usersOnLogin: false },
                users: [user({ id: 1, roles: ['admin'] }), user({ id: 2, username: 'guest', roles: ['guest'] })],
            })
        )
        const res = await fetchUsers()
        expect(call().url).toBe('/auth/users')
        expect(call().method).toBe('GET')
        expect(res).toEqual({ ok: true, data: { users: [user({ id: 1, roles: ['admin'] })], isAdminView: true } })
    })

    it('reports a non-admin view (empty settings) and failures', async () => {
        http.mockReturnValueOnce(ok({ settings: {}, users: [] }))
        expect(await fetchUsers()).toEqual({ ok: true, data: { users: [], isAdminView: false } })

        http.mockReturnValueOnce(err(500, { msg: 'boom' }))
        expect(await fetchUsers()).toEqual({ ok: false, status: 500, message: 'boom' })

        http.mockReturnValueOnce(err(403, { msg: 'Only admins can do that!', error: 'forbidden' }))
        expect(await fetchUsers()).toEqual({ ok: false, status: 403, message: 'Only admins can do that!' })
    })

    it('creates a plain user with a single request', async () => {
        http.mockReturnValueOnce(ok(user({ id: 7, username: 'bob', roles: [] })))
        const res = await createUser({ username: ' bob ', password: 'pw', role: 'user' })

        expect(http).toHaveBeenCalledTimes(1)
        expect(call()).toMatchObject({
            url: '/auth/profile/create',
            method: 'POST',
            data: { username: 'bob', password: 'pw', roles: ['user'] },
        })
        expect(res).toEqual({ ok: true, data: user({ id: 7, username: 'bob', roles: [] }) })
    })

    it('applies a non-default role with a follow-up update (server ignores roles on create)', async () => {
        http.mockReturnValueOnce(ok(user({ id: 7, username: 'bob', roles: [] })))
        http.mockReturnValueOnce(ok(user({ id: 7, username: 'bob', roles: ['curator'] })))

        const res = await createUser({ username: 'bob', password: 'pw', role: 'curator' })
        expect(call(1)).toMatchObject({ url: '/auth/profile/update', method: 'PUT', data: { id: 7, roles: ['curator'] } })
        expect(res).toEqual({ ok: true, data: user({ id: 7, username: 'bob', roles: ['curator'] }) })
    })

    it('accepts the first-account response shape {user, userhome}', async () => {
        http.mockReturnValueOnce(ok({ user: user({ id: 1, roles: ['admin'] }), userhome: '/home/x' }))
        const res = await createUser({ username: 'alice', password: 'pw', role: 'admin' })
        expect(http).toHaveBeenCalledTimes(1)
        expect(res).toEqual({ ok: true, data: user({ id: 1, roles: ['admin'] }) })
    })

    it('shows create errors from the server as is', async () => {
        http.mockReturnValueOnce(err(400, { msg: 'Username already exists' }))
        expect(await createUser({ username: 'bob', password: 'pw', role: 'user' })).toEqual({
            ok: false,
            status: 400,
            message: 'Username already exists',
        })
    })

    it('says which account was created when the role could not be applied', async () => {
        http.mockReturnValueOnce(ok(user({ id: 7, username: 'bob', roles: [] })))
        http.mockReturnValueOnce(err(403, { msg: 'Only admins can update roles' }))
        expect(await createUser({ username: 'bob', password: 'pw', role: 'admin' })).toEqual({
            ok: false,
            status: 403,
            message: 'bob: Only admins can update roles',
        })
    })

    it('changes role and password without sending unchanged fields', async () => {
        http.mockReturnValue(ok(user({ id: 2, roles: ['admin'] })))

        await updateUser(2, ['user'], { role: 'admin' })
        expect(call(0).data).toEqual({ id: 2, roles: ['admin'] })

        await updateUser(2, ['admin'], { password: 'new-secret' })
        expect(call(1).data).toEqual({ id: 2, password: 'new-secret' })
    })

    it('surfaces the last-admin rule from the server', async () => {
        http.mockReturnValueOnce(err(400, { msg: 'Cannot remove the only admin' }))
        expect(await updateUser(1, ['admin'], { role: 'user' })).toEqual({
            ok: false,
            status: 400,
            message: 'Cannot remove the only admin',
        })
    })

    it('deletes by username', async () => {
        http.mockReturnValueOnce(ok({ msg: 'User bob deleted' }))
        expect(await deleteUser('bob')).toEqual({ ok: true, data: 'User bob deleted' })
        expect(call()).toMatchObject({ url: '/auth/profile/delete', method: 'DELETE', data: { username: 'bob' } })

        http.mockReturnValueOnce(err(400, { msg: 'Sorry! you cannot delete yourselfu' }))
        expect(await deleteUser('alice')).toMatchObject({ ok: false, message: 'Sorry! you cannot delete yourselfu' })
    })
})
