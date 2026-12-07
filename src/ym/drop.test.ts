import { describe, expect, it, vi } from 'vitest'

vi.mock('@/requests/useAxios', () => ({ default: vi.fn() }))

import { DropJob, isActive, progressPercent } from '@/requests/drop'

const job = (over: Partial<DropJob>): DropJob => ({
    id: 'j1',
    url: 'https://music.yandex.ru/album/1',
    state: 'downloading',
    total: 10,
    done: 0,
    ...over,
})

describe('dropbox jobs as shown on the downloads page', () => {
    it('computes progress by finished tracks', () => {
        expect(progressPercent(job({ done: 0 }))).toBe(0)
        expect(progressPercent(job({ done: 4, total: 10 }))).toBe(40)
        expect(progressPercent(job({ done: 10, total: 10 }))).toBe(100)
        // a job whose track list is not known yet
        expect(progressPercent(job({ state: 'resolving', total: 0, done: 0 }))).toBe(8)
        expect(progressPercent(null)).toBe(0)
        // never above 100 even if the server over-reports
        expect(progressPercent(job({ done: 12, total: 10 }))).toBe(100)
    })

    it('knows which jobs still need polling', () => {
        expect(isActive(job({ state: 'queued' }))).toBe(true)
        expect(isActive(job({ state: 'resolving' }))).toBe(true)
        expect(isActive(job({ state: 'downloading' }))).toBe(true)
        expect(isActive(job({ state: 'finished' }))).toBe(false)
        expect(isActive(job({ state: 'error' }))).toBe(false)
        expect(isActive(null)).toBe(false)
    })
})
