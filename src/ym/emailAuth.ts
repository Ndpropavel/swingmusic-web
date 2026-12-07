/**
 * Client-side rules for the e-mail login/registration form. They mirror the
 * server (repo: src/swingmusic/api/account.py) so most mistakes are caught
 * before a request; the server stays the authority.
 */

export const MIN_PASSWORD_LENGTH = 8
export const MAX_PASSWORD_LENGTH = 256

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export type EmailAuthMode = 'login' | 'register'

export interface EmailAuthInput {
    email: string
    password: string
    confirm?: string
    username?: string
}

/** i18n keys under `EmailAuth.Errors` */
export type EmailAuthError =
    | 'EmailRequired'
    | 'InvalidEmail'
    | 'PasswordRequired'
    | 'WeakPassword'
    | 'PasswordMismatch'
    | 'ReservedUsername'
    | 'EmailTaken'
    | 'UsernameTaken'
    | 'RegistrationClosed'
    | 'InvalidCredentials'
    | 'Throttled'
    | 'Banned'
    | 'Generic'

export function isValidEmail(value: string): boolean {
    const email = value.trim()
    return email.length > 0 && email.length <= 254 && EMAIL_RE.test(email)
}

/** Returns the first problem with the form, or null when it can be sent. */
export function validateEmailAuth(mode: EmailAuthMode, input: EmailAuthInput): EmailAuthError | null {
    const email = input.email.trim()
    if (!email) return 'EmailRequired'

    if (mode === 'login') {
        // login also accepts a plain username
        return input.password ? null : 'PasswordRequired'
    }

    if (!isValidEmail(email)) return 'InvalidEmail'
    if (input.password.length < MIN_PASSWORD_LENGTH || input.password.length > MAX_PASSWORD_LENGTH) {
        return 'WeakPassword'
    }
    if (input.password !== (input.confirm ?? '')) return 'PasswordMismatch'
    if ((input.username ?? '').trim().toLowerCase() === 'guest') return 'ReservedUsername'
    return null
}

const SERVER_ERRORS: Record<string, EmailAuthError> = {
    invalid_email: 'InvalidEmail',
    weak_password: 'WeakPassword',
    username_reserved: 'ReservedUsername',
    email_taken: 'EmailTaken',
    username_taken: 'UsernameTaken',
    registration_closed: 'RegistrationClosed',
    invalid_credentials: 'InvalidCredentials',
    throttled: 'Throttled',
    banned: 'Banned',
}

/** Maps a failed response of /api/auth/{login,register} to an i18n key. */
export function serverErrorKey(res: { status: number; data?: any }): EmailAuthError {
    const code = res.data?.error
    if (typeof code === 'string' && code in SERVER_ERRORS) return SERVER_ERRORS[code]
    if (res.status === 401) return 'InvalidCredentials'
    if (res.status === 429) return 'Throttled'
    if (res.status === 409) return 'EmailTaken'
    return 'Generic'
}
