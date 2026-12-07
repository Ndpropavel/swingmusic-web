import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

// a callable axios with the `defaults` object config.ts writes the base URL to
vi.mock('axios', () => ({ default: Object.assign(vi.fn(), { defaults: {} }) }))
// useAxios is real; only its UI side effects (spinner, login modal on 401) are stubbed
vi.mock('@/stores/loader', () => ({ default: () => ({ startLoading: vi.fn(), stopLoading: vi.fn() }) }))
vi.mock('@/stores/modal', () => ({ default: () => ({ showLoginModal: vi.fn(), hideModal: vi.fn() }) }))

import axios from 'axios'
import {
    getNotifyStatus,
    notifyErrorFrom,
    parseRecipients,
    sendNotification,
    validateNotify,
} from '@/ym/notify'

const http = axios as unknown as ReturnType<typeof vi.fn>
const ok = (data: unknown) => Promise.resolve({ status: 200, data })
const err = (status: number, data: unknown) =>
    Promise.reject(Object.assign(new Error(`status ${status}`), { response: { status, data } }))

const draft = { subject: 'Hello', message: 'Body', to: '' }

beforeEach(() => {
    setActivePinia(createPinia())
    http.mockReset()
})

describe('notification form', () => {
    it('splits recipients on commas, semicolons and spaces, dropping duplicates', () => {
        expect(parseRecipients('')).toEqual([])
        expect(parseRecipients(' A@x.io, b@x.io;\nc@x.io  a@x.io ')).toEqual(['a@x.io', 'b@x.io', 'c@x.io'])
    })

    it('validates before sending', () => {
        expect(validateNotify(draft)).toBeNull()
        expect(validateNotify({ ...draft, subject: '   ' })).toEqual({ key: 'SubjectRequired' })
        expect(validateNotify({ ...draft, subject: 'x'.repeat(201) })).toEqual({ key: 'SubjectTooLong' })
        expect(validateNotify({ ...draft, message: 'x'.repeat(20001) })).toEqual({ key: 'MessageTooLong' })
        expect(validateNotify({ ...draft, to: 'ok@x.io, nope' })).toEqual({ key: 'InvalidRecipient', detail: 'nope' })
        const many = Array.from({ length: 51 }, (_, i) => `u${i}@x.io`).join(',')
        expect(validateNotify({ ...draft, to: many })).toEqual({ key: 'TooManyRecipients' })
    })

    it('maps SMTP failures to clear messages, anything else to the server text', () => {
        expect(notifyErrorFrom({ status: 503, data: { error: 'smtp_not_configured' } })).toEqual({ key: 'NotConfigured' })
        expect(notifyErrorFrom({ status: 502, data: { error: 'smtp_error' } })).toEqual({ key: 'SmtpError' })
        expect(notifyErrorFrom({ status: 403, data: { msg: 'Only admins can notify other addresses' } })).toEqual({
            key: 'Server',
            detail: 'Only admins can notify other addresses',
        })
    })
})

describe('notify API', () => {
    it('reads the SMTP status', async () => {
        http.mockReturnValueOnce(ok({ configured: true }))
        expect(await getNotifyStatus()).toEqual({ configured: true })
        expect(http.mock.calls[0][0]).toMatchObject({ url: '/api/notify/status', method: 'GET' })

        http.mockReturnValueOnce(ok({ configured: false }))
        expect(await getNotifyStatus()).toEqual({ configured: false })

        http.mockReturnValueOnce(err(500, { msg: 'Internal Server Error' }))
        expect(await getNotifyStatus()).toBeNull()
    })

    it('sends subject, message and parsed recipients', async () => {
        http.mockReturnValueOnce(ok({ sent: 2, recipients: ['a@x.io', 'b@x.io'] }))
        const res = await sendNotification({ subject: ' Hi ', message: 'Text', to: 'a@x.io; b@x.io' })

        expect(http.mock.calls[0][0]).toMatchObject({
            url: '/api/notify',
            method: 'POST',
            data: { subject: 'Hi', message: 'Text', to: ['a@x.io', 'b@x.io'] },
        })
        expect(res).toEqual({ ok: true, data: { sent: 2, recipients: ['a@x.io', 'b@x.io'] } })
    })

    it('sends to self with an empty recipient list', async () => {
        http.mockReturnValueOnce(ok({ sent: 1, recipients: ['me@x.io'] }))
        await sendNotification(draft)
        expect(http.mock.calls[0][0].data.to).toEqual([])
    })

    it('turns 503 into "SMTP is not configured"', async () => {
        http.mockReturnValueOnce(err(503, { msg: 'SMTP is not configured: SMTP_HOST', error: 'smtp_not_configured' }))
        expect(await sendNotification(draft)).toEqual({ ok: false, error: { key: 'NotConfigured' } })
    })

    it('does not call the server for an invalid form', async () => {
        expect(await sendNotification({ ...draft, subject: '' })).toEqual({ ok: false, error: { key: 'SubjectRequired' } })
        expect(http).not.toHaveBeenCalled()
    })
})
