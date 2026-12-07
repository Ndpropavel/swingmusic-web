import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'

const toggleExpand = vi.fn()
const showQueue = vi.fn()
const playPause = vi.fn()
const playNext = vi.fn()

const current = {
    title: 'Midnight City',
    trackhash: 'abc123',
    duration: 240,
    artists: [{ name: 'M83' }],
    album: 'Hurry Up',
    albumhash: 'alb1',
    image: 'alb1.webp?pathhash=p1',
    is_favorite: false,
}

vi.mock('@/stores/queue', () => ({
    default: () => ({
        currenttrack: current,
        playing: true,
        playPause,
        playNext,
        playPrev: vi.fn(),
        seek: vi.fn(),
        shuffleQueue: vi.fn(),
    }),
}))
vi.mock('@/stores/queue/tracklist', () => ({ default: () => ({ shuffled: false }) }))
vi.mock('@/stores/player', () => ({
    audioSource: { playingSource: null },
    currentAudioTimeMs: { value: 0 },
}))
vi.mock('@/requests/favorite', () => ({
    addFavorite: vi.fn(() => Promise.resolve()),
    removeFavorite: vi.fn(() => Promise.resolve()),
}))
vi.mock('@/config', () => ({ paths: { images: { thumb: { small: '/img/thumbnail/small/' } } } }))

import PlayerBar from './PlayerBar.vue'

async function render() {
    const app = createSSRApp(PlayerBar, { expanded: false })
    app.config.globalProperties.$t = (key: string) => key
    
    return renderToString(app)
}

beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
})

afterEach(() => {
    vi.useRealTimers()
})

describe('player bar', () => {
    it('shows the current track, its cover and the transport controls', async () => {
        const html = await render()

        expect(html).toContain('Midnight City')
        expect(html).toContain('M83')
        // cover comes from the server image route
        expect(html).toContain('/img/thumbnail/small/alb1.webp?pathhash=p1')
        // a like button and a queue (playlist) entry are present
        expect(html).toContain('class="ym-like')
        expect(html).toContain('YMPlayer.Queue')
    })

    it('starts with an empty state', async () => {
        const original = current.title
        ;(current as any).title = ''
        try {
            const html = await render()
            expect(html).toContain('class="ym-player empty"')
            expect(html).toContain('YMPlayer.NothingPlaying')
        } finally {
            ;(current as any).title = original
        }
    })

})
