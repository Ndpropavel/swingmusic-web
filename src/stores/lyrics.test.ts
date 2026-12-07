import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

// config.ts reads window.location at import time (browser only)
vi.mock('@/config', () => ({
    getBaseUrl: () => '',
    paths: {
        api: {
            lyrics: '/api/lyrics',
            collections: { base: '/collections' },
            files: '/file',
        },
        images: { thumb: { small: '/img/thumbnail/small/' } },
    },
}))
vi.mock('@/stores/player', () => ({
    currentAudioTimeMs: { value: 0 },
    usePlayer: () => ({ audio: null }),
}))
vi.mock('@/stores/queue', () => ({
    default: () => ({
        currenttrack: { trackhash: 'h1', title: 'T', artists: [], filepath: '/m/a.mp3', image: 'img.webp?pathhash=p' },
        currenttrackhash: 'h1',
    }),
}))
vi.mock('@/requests/plugins/lyrics', () => ({ findLyrics: vi.fn() }))
vi.mock('@/requests/serverLyrics', () => ({
    lyricsTrackId: () => 'img.webp%3Fpathhash%3Dp/a.mp3',
    getServerLyrics: vi.fn(),
    toPlayerLines: (data: any) => data.lines,
}))
vi.mock('@/router', () => ({ router: { push: vi.fn() }, Routes: {} }))
vi.mock('@/utils/lyrics/flipScroll', () => ({ animateLineChange: vi.fn() }))

import { getServerLyrics } from '@/requests/serverLyrics'
import { findLyrics } from '@/requests/plugins/lyrics'
import useLyrics from './lyrics'

const mockServer = vi.mocked(getServerLyrics)
const mockPlugin = vi.mocked(findLyrics)

describe('lyrics store uses only our server', () => {
    beforeEach(() => {
        setActivePinia(createPinia())
        mockServer.mockReset()
        mockPlugin.mockReset()
    })

    it('loads lines from GET /api/lyrics when the server has them', async () => {
        mockServer.mockResolvedValue({
            status: 'ok',
            format: 'lrc',
            synced: true,
            copyright: '',
            lines: [
                { index: 0, time: 1000, text: 'one' },
                { index: 1, time: 2000, text: 'two' },
            ],
        } as any)

        const lyrics = useLyrics()
        await lyrics.getLyrics()

        expect(lyrics.exists).toBe(true)
        expect(lyrics.synced).toBe(true)
        expect(lyrics.lyrics.map(line => line.text)).toEqual(['one', 'two'])
        expect(mockPlugin).not.toHaveBeenCalled()
    })

    it('on not_found or error never falls back to an online lyrics provider', async () => {
        mockServer.mockResolvedValue({ status: 'not_found', format: 'plain', synced: false, lines: [] } as any)

        const lyrics = useLyrics()
        await lyrics.getLyrics()

        expect(lyrics.exists).toBe(false)
        expect(lyrics.lyrics).toEqual([])
        expect(mockPlugin).not.toHaveBeenCalled()

        mockServer.mockRejectedValue(new Error('network'))
        await lyrics.getLyrics()
        expect(mockPlugin).not.toHaveBeenCalled()
    })
})
