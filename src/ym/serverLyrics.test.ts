import { describe, expect, it, vi } from 'vitest'

// config.ts reads window.location at import time (browser only)
vi.mock('@/config', () => ({ paths: { api: { lyrics: '/api/lyrics' }, images: { thumb: { small: '/img/thumbnail/small/' } } } }))
vi.mock('@/requests/useAxios', () => ({ default: vi.fn() }))
vi.mock('@/stores/player', () => ({ currentAudioTimeMs: { value: 0 } }))

import { activeLineFor, activeLineIndex } from '@/stores/serverLyrics'
import { getServerLyrics, lyricsTrackId, toPlayerLines } from '@/requests/serverLyrics'
import useAxios from '@/requests/useAxios'

// The store itself is a thin wrapper around these pure helpers (and is
// exercised end-to-end in the running app); the time -> line mapping is the
// part worth pinning down in unit tests.
describe('lyrics line timing', () => {
    const synced = {
        status: 'ok' as const,
        format: 'lrc' as const,
        synced: true,
        lines: [
            { index: 0, time: 1000, text: 'one' },
            { index: 1, time: 5000, text: 'two' },
            { index: 2, time: 9000, text: 'three' },
        ],
    }
    const playerLines = toPlayerLines(synced)

    it('highlights the line being sung', () => {
        expect(activeLineFor(playerLines, true, 0)).toBe(-1)
        expect(activeLineFor(playerLines, true, 999)).toBe(-1)
        expect(activeLineFor(playerLines, true, 1000)).toBe(0)
        expect(activeLineFor(playerLines, true, 4999)).toBe(0)
        expect(activeLineFor(playerLines, true, 5000)).toBe(1)
        expect(activeLineFor(playerLines, true, 12000)).toBe(2)
        // seeking backwards re-derives the line (no timers involved)
        expect(activeLineFor(playerLines, true, 1500)).toBe(0)
    })

    it('never highlights plain lyrics', () => {
        const plain = toPlayerLines({ ...synced, synced: false, format: 'plain', lines: [{ index: 0, text: 'a' }, { index: 1, text: 'b' }] })
        expect(plain.map(l => l.time)).toEqual([-1, -1])
        expect(activeLineFor(plain, false, 5000)).toBe(-1)
        expect(activeLineFor([], false, 5000)).toBe(-1)
    })

    it('returns -1 for a closed / not-found result', () => {
        expect(toPlayerLines({ status: 'not_found', format: 'plain', synced: false, lines: [] })).toEqual([])
        expect(toPlayerLines(null)).toEqual([])
        expect(activeLineIndex([], 5000)).toBe(-1)
    })

    it('treats an invalid audio position as "nothing sung yet"', () => {
        expect(activeLineFor(playerLines, true, -1)).toBe(-1)
        expect(activeLineFor(playerLines, true, 0)).toBe(-1)
    })
    it('addresses a track as <pathhash>/<filename> under /api/lyrics', async () => {
        const get = vi.mocked(useAxios)
        get.mockResolvedValueOnce({ data: synced } as any)

        const id = lyricsTrackId({
            image: 'abc123.webp?pathhash=deadbeef',
            filepath: '/music/Artist/Album/song.mp3',
            trackhash: 'trackhash',
        })
        // the client's id for a file is its folder pathhash + the file name
        expect(id).toBe('abc123.webp?pathhash=deadbeef/song.mp3')
        expect(lyricsTrackId({ trackhash: 'only' })).toBe('only')

        await getServerLyrics(id)
        expect(get).toHaveBeenCalledWith({ url: '/api/lyrics/abc123.webp%3Fpathhash%3Ddeadbeef/song.mp3', method: 'GET' })
    })
})
