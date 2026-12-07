import { describe, expect, it } from 'vitest'

import { isValidEmail, serverErrorKey, validateEmailAuth } from '@/ym/emailAuth'

describe('e-mail auth form', () => {
    it('validates e-mail addresses like the server', () => {
        expect(isValidEmail(' me@example.com ')).toBe(true)
        for (const bad of ['', 'me', 'me@', '@x.io', 'a b@x.io', 'a@x', 'a'.repeat(250) + '@x.io']) {
            expect(isValidEmail(bad)).toBe(false)
        }
    })

    it('login needs an identifier and a password, username allowed', () => {
        expect(validateEmailAuth('login', { email: '', password: 'x' })).toBe('EmailRequired')
        expect(validateEmailAuth('login', { email: 'me@x.io', password: '' })).toBe('PasswordRequired')
        expect(validateEmailAuth('login', { email: 'admin', password: 'x' })).toBeNull()
    })

    it('registration enforces e-mail, password length, confirmation and reserved names', () => {
        const ok = { email: 'me@x.io', password: 'longenough', confirm: 'longenough' }
        expect(validateEmailAuth('register', ok)).toBeNull()
        expect(validateEmailAuth('register', { ...ok, email: 'admin' })).toBe('InvalidEmail')
        expect(validateEmailAuth('register', { ...ok, password: 'short', confirm: 'short' })).toBe('WeakPassword')
        expect(validateEmailAuth('register', { ...ok, confirm: 'different' })).toBe('PasswordMismatch')
        expect(validateEmailAuth('register', { ...ok, username: ' Guest ' })).toBe('ReservedUsername')
    })

    it('maps server errors to messages', () => {
        expect(serverErrorKey({ status: 409, data: { error: 'email_taken' } })).toBe('EmailTaken')
        expect(serverErrorKey({ status: 409, data: { error: 'username_taken' } })).toBe('UsernameTaken')
        expect(serverErrorKey({ status: 403, data: { error: 'registration_closed' } })).toBe('RegistrationClosed')
        expect(serverErrorKey({ status: 401, data: {} })).toBe('InvalidCredentials')
        expect(serverErrorKey({ status: 429, data: { error: 'throttled' } })).toBe('Throttled')
        expect(serverErrorKey({ status: 500, data: undefined })).toBe('Generic')
    })
})
