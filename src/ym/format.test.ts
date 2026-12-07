import { describe, expect, it } from 'vitest'

import { artistNames, formatDuration, formatEta, formatTimeMs } from './format'

describe('time formatting', () => {
    it('formats durations as m:ss and h:mm:ss', () => {
        expect(formatDuration(240)).toBe('4:00')
        expect(formatDuration(59)).toBe('0:59')
        expect(formatDuration(3725)).toBe('1:02:05')
        expect(formatDuration(0)).toBe('-:--')
        expect(formatDuration(null)).toBe('-:--')
    })

    it('formats the playback position (ms), rounding to the nearest second', () => {
        expect(formatTimeMs(0)).toBe('-:--')
        expect(formatTimeMs(61400)).toBe('1:01')
        expect(formatTimeMs(61500)).toBe('1:02')
    })

    it('joins artist names', () => {
        expect(artistNames({ artists: [{ name: 'A' }, { name: 'B' }] })).toBe('A, B')
        expect(artistNames(undefined)).toBe('')
    })

    it('formats the dropbox eta', () => {
        expect(formatEta(0)).toBe('')
        expect(formatEta(30)).toBe('30 c')
        expect(formatEta(600)).toBe('10 мин')
        expect(formatEta(3900)).toBe('1 ч 5 мин')
    })
})
