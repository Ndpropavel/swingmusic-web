/**
 * SMTP notifications (server: src/swingmusic/api/account.py).
 *
 *   GET  /api/notify/status  -> {configured: boolean}
 *   POST /api/notify         {subject, message, to?} -> {sent, recipients}
 *        503 smtp_not_configured, 502 smtp_error, 400/403 with `msg`
 */
import { paths } from '@/config'
import useAxios from '@/requests/useAxios'
import { isValidEmail } from '@/ym/emailAuth'
import { serverMessage } from '@/ym/users'

/** Same cap as the server. */
export const MAX_RECIPIENTS = 50
export const MAX_SUBJECT_LENGTH = 200
export const MAX_MESSAGE_LENGTH = 20000

export interface NotifyStatus {
    configured: boolean
}

export interface NotifyInput {
    subject: string
    message: string
    /** comma / semicolon / whitespace separated; empty = own e-mail */
    to: string
}

export interface NotifySent {
    sent: number
    recipients: string[]
}

/**
 * i18n keys under `YMAccount.Notify.Errors`. `Server` means "show the
 * server's message as is" (it comes in `message`).
 */
export type NotifyErrorKey =
    | 'SubjectRequired'
    | 'SubjectTooLong'
    | 'MessageTooLong'
    | 'TooManyRecipients'
    | 'InvalidRecipient'
    | 'NotConfigured'
    | 'SmtpError'
    | 'Server'

export interface NotifyError {
    key: NotifyErrorKey
    /** offending address for InvalidRecipient, server text for Server */
    detail?: string
}

export type NotifyResult = { ok: true; data: NotifySent } | { ok: false; error: NotifyError }

export function parseRecipients(to: string): string[] {
    const seen = new Set<string>()
    for (const part of to.split(/[\s,;]+/)) {
        const email = part.trim().toLowerCase()
        if (email) seen.add(email)
    }
    return [...seen]
}

export function validateNotify(input: NotifyInput): NotifyError | null {
    const subject = input.subject.trim()
    if (!subject) return { key: 'SubjectRequired' }
    if (subject.length > MAX_SUBJECT_LENGTH) return { key: 'SubjectTooLong' }
    if (input.message.length > MAX_MESSAGE_LENGTH) return { key: 'MessageTooLong' }

    const recipients = parseRecipients(input.to)
    if (recipients.length > MAX_RECIPIENTS) return { key: 'TooManyRecipients' }
    const bad = recipients.find(r => !isValidEmail(r))
    if (bad) return { key: 'InvalidRecipient', detail: bad }
    return null
}

/** `null` when the status could not be fetched (network/auth problem). */
export async function getNotifyStatus(): Promise<NotifyStatus | null> {
    const res = await useAxios({ url: paths.api.notify.status, method: 'GET' })
    if (res.status !== 200 || !res.data || typeof res.data !== 'object') return null
    return { configured: (res.data as Partial<NotifyStatus>).configured === true }
}

export function notifyErrorFrom(res: { status: number; data?: unknown; error?: string }): NotifyError {
    const code = (res.data as { error?: unknown } | undefined)?.error
    if (res.status === 503 || code === 'smtp_not_configured') return { key: 'NotConfigured' }
    if (res.status === 502 || code === 'smtp_error') return { key: 'SmtpError' }
    return { key: 'Server', detail: serverMessage(res) }
}

export async function sendNotification(input: NotifyInput): Promise<NotifyResult> {
    const invalid = validateNotify(input)
    if (invalid) return { ok: false, error: invalid }

    const res = await useAxios({
        url: paths.api.notify.send,
        method: 'POST',
        props: { subject: input.subject.trim(), message: input.message, to: parseRecipients(input.to) },
    })
    if (res.status !== 200) return { ok: false, error: notifyErrorFrom(res) }

    const body = (res.data ?? {}) as Partial<NotifySent>
    return {
        ok: true,
        data: {
            sent: typeof body.sent === 'number' ? body.sent : 0,
            recipients: Array.isArray(body.recipients) ? body.recipients : [],
        },
    }
}
