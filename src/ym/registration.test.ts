import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

// a callable axios with the `defaults` object config.ts writes the base URL to
vi.mock('axios', () => ({ default: Object.assign(vi.fn(), { defaults: {} }) }))
// useAxios is real; only its UI side effects (spinner, login modal on 401) are stubbed
vi.mock('@/stores/loader', () => ({ default: () => ({ startLoading: vi.fn(), stopLoading: vi.fn() }) }))
vi.mock('@/stores/modal', () => ({ default: () => ({ showLoginModal: vi.fn(), hideModal: vi.fn() }) }))

import axios from 'axios'
import useAuth from '@/stores/auth'
import {
    CLOSED_TTL_MS,
    STORAGE_KEY,
    clearRegistrationClosed,
    markRegistrationClosed,
    readClosed,
    registrationClosed,
} from '@/ym/registration'

const http = axios as unknown as ReturnType<typeof vi.fn>

function memoryStorage() {
    const data = new Map<string, string>()
    return {
        getItem: (k: string) => data.get(k) ?? null,
        setItem: (k: string, v: string) => void data.set(k, v),
        removeItem: (k: string) => void data.delete(k),
        data,
    }
}

beforeEach(() => {
    setActivePinia(createPinia())
    http.mockReset()
    clearRegistrationClosed()
})

describe('registration closed flag', () => {
    it('is remembered for a day, then forgotten', () => {
        const storage = memoryStorage()
        const now = 1_000_000_000_000
        expect(readClosed(storage, now)).toBe(false)

        markRegistrationClosed(storage, now)
        expect(registrationClosed.value).toBe(true)
        expect(readClosed(storage, now + CLOSED_TTL_MS - 1)).toBe(true)

        expect(readClosed(storage, now + CLOSED_TTL_MS + 1)).toBe(false)
        expect(storage.data.has(STORAGE_KEY)).toBe(false)
    })

    it('ignores garbage and future timestamps', () => {
        const storage = memoryStorage()
        storage.setItem(STORAGE_KEY, 'nope')
        expect(readClosed(storage, 5)).toBe(false)
        storage.setItem(STORAGE_KEY, '100')
        expect(readClosed(storage, 50)).toBe(false)
        expect(readClosed(null)).toBe(false)
    })

    it('is set by the auth store when the server answers registration_closed', async () => {
        http.mockReturnValueOnce(
            Promise.reject(
                Object.assign(new Error('403'), {
                    response: { status: 403, data: { msg: 'Registration is closed', error: 'registration_closed' } },
                })
            )
        )

        const error = await useAuth().register('me@x.io', 'longenough')
        expect(error).toBe('RegistrationClosed')
        expect(registrationClosed.value).toBe(true)
    })

    it('is not set by other registration errors', async () => {
        http.mockReturnValueOnce(
            Promise.reject(
                Object.assign(new Error('409'), { response: { status: 409, data: { error: 'email_taken' } } })
            )
        )
        expect(await useAuth().register('me@x.io', 'longenough')).toBe('EmailTaken')
        expect(registrationClosed.value).toBe(false)
    })
})
