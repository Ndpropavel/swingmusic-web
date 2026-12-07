// SSR smoke test of the AppShell with its built-in child views (temp sandbox tool).
import { describe, expect, it, vi } from 'vitest'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

const MESSAGES: Record<string, string> = {
    'YMNav.Brand': 'Swing Music', 'YMNav.Home': 'Home', 'YMNav.Search': 'Search',
    'YMNav.Tracks': 'My tracks', 'YMNav.Albums': 'Albums', 'YMNav.Artists': 'Artists',
    'YMNav.Playlists': 'Playlists', 'YMNav.Downloads': 'Downloads',
    'YMNav.NowPlaying': 'Now playing', 'YMNav.Scan': 'Scan library', 'YMNav.Scanning': 'Scanning...',
    'YMNav.ScanStarted': 'Library scan started', 'YMNav.Settings': 'Settings', 'YMNav.Menu': 'Menu',
    'YMNav.SearchPlaceholder': 'Search', 'YMDownloads.Title': 'Downloads',
    'YMDownloads.Download': 'Download', 'YMDownloads.History': 'Recent jobs', 'YMDownloads.Empty': 'No downloads yet',
    'YMPlayer.NothingPlaying': 'Nothing playing', 'YMPlayer.Play': 'Play', 'YMPlayer.Pause': 'Pause',
    'YMPlayer.Shuffle': 'Shuffle', 'YMPlayer.Repeat': 'Repeat', 'YMPlayer.Queue': 'Queue',
    'YMPlayer.Previous': 'Previous', 'YMPlayer.Next': 'Next', 'YMPlayer.Expand': 'Expand',
    'YMTrack.Like': 'Like', 'YMQueue.Title': 'Queue', 'YMQueue.Empty': 'Queue is empty', 'YMQueue.Close': 'Close',
    'YMNowPlaying.Title': 'Now playing', 'YMNowPlaying.Close': 'Close', 'YMNowPlaying.NoLyrics': 'No lyrics',
    'YMHome.Title': 'Good evening', 'YMHome.RecentlyPlayed': 'Recently played', 'YMHome.RecentlyAdded': 'Recently added',
    'YMLibrary.Tracks': 'Tracks', 'YMLibrary.Albums': 'Albums', 'YMLibrary.Artists': 'Artists',
    'YMLibrary.Empty': 'Nothing here yet', 'YMLibrary.Loading': 'Loading...',
}

vi.mock('vue-router', () => ({
    useRoute: () => ({ name: 'YmHomePage', path: '/' }),
    useRouter: () => ({ push: vi.fn(), replace: vi.fn(), resolve: () => ({ href: '/' }) }),
    createRouter: vi.fn(),
    createWebHashHistory: vi.fn(),
    RouterLink: { name: 'RouterLink', props: ['to'], render() { return h('a', { href: '#' }, this.$slots.default?.()) } },
    RouterView: {
        name: 'RouterView',
        props: ['kind'],
        setup(props: any) {
            return () => h('section', { 'data-view': 'router-view', 'data-kind': props.kind ?? '' }, 'view')
        },
    },
}))
vi.mock('@/stores/queue', () => ({ default: () => ({ currenttrack: null, playing: false }) }))
vi.mock('@/stores/queue/tracklist', () => ({ default: () => ({ shuffled: false }) }))
vi.mock('@/stores/player', () => ({ audioSource: { playingSource: null }, currentAudioTimeMs: { value: 0 } }))
vi.mock('@/composables/state', () => ({ default: { loading: { value: false } } }))

import AppShell from '@/views/ym/AppShell.vue'

async function render(slot: any = undefined) {
    const app = createSSRApp({ render: () => h(AppShell, null, slot ? { default: slot } : {}) })
    app.config.globalProperties.$t = (key: string) => MESSAGES[key] ?? key
    app.config.globalProperties.useDialog = () => ({ showSettingsModal: vi.fn() })
    return renderToString(app)
}

describe('AppShell (Yandex Music style)', () => {
    it('renders sidebar navigation with all seven sections', async () => {
        const html = await render()
        for (const label of ['Home', 'Search', 'My tracks', 'Albums', 'Artists', 'Playlists', 'Downloads']) {
            expect(html).toContain(label)
        }
        expect(html).toMatch(/class="ym-sidebar"/)
    })

    it('has a scan button and a bottom player bar', async () => {
        const html = await render()
        expect(html).toContain('data-test="scan-button"')
        expect(html).toContain('ym-player')
    })

    it('renders the downloads page with its form', async () => {
        const DownloadsPage = (await import('@/views/ym/DownloadsPage.vue')).default
        const app = createSSRApp({ render: () => h(DownloadsPage) })
        app.config.globalProperties.$t = (key: string) => MESSAGES[key] ?? key
        const html = await renderToString(app)
        expect(html).toContain('Downloads')
        expect(html).toMatch(/<input/)
    })
})
