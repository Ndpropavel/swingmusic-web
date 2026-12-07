import { describe, expect, it, vi } from 'vitest'
import { createI18n } from 'vue-i18n'

import en from '@/locales/en_US.json'

type Tree = { [key: string]: string | Tree }

function keys(tree: Tree, prefix: string): string[] {
    return Object.entries(tree).flatMap(([k, v]) =>
        typeof v === 'string' ? [`${prefix}.${k}`] : keys(v, `${prefix}.${k}`)
    )
}

describe('strings of the users / account pages', () => {
    it('all compile and render (no stray vue-i18n syntax such as a bare @)', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        const error = vi.spyOn(console, 'error').mockImplementation(() => {})
        const i18n = createI18n({ legacy: false, locale: 'en_US', messages: { en_US: en } })
        const t = i18n.global.t

        const all = [
            ...keys(en.YMUsers as Tree, 'YMUsers'),
            ...keys(en.YMAccount as Tree, 'YMAccount'),
            'YMNav.Users',
            'YMNav.Account',
            'EmailAuth.RegistrationClosedNote',
        ]
        const params = { user: 'bob', role: 'Admin', email: 'a@x.io', max: 50, min: 8, to: 'a@x.io' }
        for (const key of all) {
            const text = t(key, params)
            expect(text, key).not.toBe(key)
            expect(text, key).not.toMatch(/\{\w+\}/)
        }
        expect(t('YMAccount.Notify.ToPlaceholder')).toBe('name@example.com, other@example.com')
        expect(warn).not.toHaveBeenCalled()
        expect(error).not.toHaveBeenCalled()
        warn.mockRestore()
        error.mockRestore()
    })
})

describe('strings of bans, complaints and appeals', () => {
    it('all compile and render with their parameters', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
        const error = vi.spyOn(console, 'error').mockImplementation(() => {})
        const i18n = createI18n({ legacy: false, locale: 'en_US', messages: { en_US: en } })
        const t = i18n.global.t

        const all = [
            ...keys(en.YMModeration as Tree, 'YMModeration'),
            'YMNav.Complaints',
            'YMNav.Bans',
            'YMAccount.MyComplaints',
            'YMTrack.More',
            'Menus.Track.Report',
            'EmailAuth.Errors.Banned',
        ]
        const params = { user: 'bob', date: 'Dec 8, 2026', action: 'Ban', id: 7, target: 'bob' }
        for (const key of all) {
            const text = t(key, params)
            expect(text, key).not.toBe(key)
            expect(text, key).not.toMatch(/\{\w+\}/)
        }
        expect(t('YMModeration.Resolve.Title', params)).toBe('Ban — #7')
        expect(t('YMModeration.Appeal.Accepted')).toContain('e-mail')
        expect(warn).not.toHaveBeenCalled()
        expect(error).not.toHaveBeenCalled()
        warn.mockRestore()
        error.mockRestore()
    })
})
