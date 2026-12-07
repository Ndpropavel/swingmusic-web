<template>
    <div class="ym-shell">
        <aside class="ym-sidebar" :class="{ open: drawer }">
            <router-link class="ym-logo" :to="{ name: 'Home' }" @click="drawer = false">
                <span class="ym-logo-mark">S</span>
                <span class="ym-logo-text">{{ $t('YMNav.Brand') }}</span>
            </router-link>

            <nav class="ym-nav">
                <router-link
                    v-for="item in items"
                    :key="item.key"
                    class="ym-nav-item"
                    :class="{ active: isActive(item) }"
                    :to="item.to"
                    @click="drawer = false"
                >
                    <component :is="item.icon" />
                    <span>{{ item.label }}</span>
                </router-link>
            </nav>

            <div class="ym-sidebar-foot">
                <button class="ym-scan" data-test="scan-button" :disabled="scanning" @click="scan">
                    <ReloadSvg />
                    <span>{{ scanning ? $t('YMNav.Scanning') : $t('YMNav.Scan') }}</span>
                </button>
                <button class="ym-scan" data-test="now-playing-button" @click="npOpen = true">
                    <HeadphonesSvg />
                    <span>{{ nowPlayingLabel }}</span>
                </button>
                <router-link
                    v-if="showAccount"
                    class="ym-scan"
                    :class="{ active: route.name === 'YmAccount' }"
                    :to="{ name: 'YmAccount' }"
                    data-test="account-link"
                    @click="drawer = false"
                >
                    <AvatarSvg />
                    <span>{{ $t('YMNav.Account') }}</span>
                </router-link>
                <button class="ym-scan" @click="openSettings()">
                    <SettingsSvg />
                    <span>{{ $t('YMNav.Settings') }}</span>
                </button>
            </div>
        </aside>

        <div v-if="drawer" class="ym-drawer-backdrop" @click="drawer = false"></div>

        <main class="ym-main">
            <header class="ym-topbar">
                <button class="ym-burger" :aria-label="$t('YMNav.Menu')" @click="drawer = true">
                    <svg viewBox="0 0 24 24" width="22" height="22"><path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none" /></svg>
                </button>
                <form class="ym-search" @submit.prevent="search">
                    <SearchSvg />
                    <input
                        id="globalsearch"
                        v-model="query"
                        type="search"
                        :placeholder="$t('YMNav.SearchPlaceholder')"
                        autocomplete="off"
                    />
                </form>
            </header>

            <div class="ym-content">
                <router-view v-slot="{ Component }">
                    <component :is="Component" />
                </router-view>
            </div>
        </main>

        <QueueDrawer :open="queueOpen" @close="queueOpen = false" />

        <PlayerBar :expanded="npOpen" @toggle-expand="npOpen = !npOpen" @show-queue="queueOpen = !queueOpen" />
        <NowPlayingOverlay :open="npOpen" @close="npOpen = false" />
    </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

import SearchSvg from '@/assets/icons/search.svg'
import HomeSvg from '@/assets/icons/home.svg'
import AlbumSvg from '@/assets/icons/album.svg'
import ArtistSvg from '@/assets/icons/artist.svg'
import PlaylistSvg from '@/assets/icons/playlist.svg'
import CloudSvg from '@/assets/icons/cloud-upload.svg'
import HeadphonesSvg from '@/assets/icons/headphones.svg'
import ReloadSvg from '@/assets/icons/reload.svg'
import SettingsSvg from '@/assets/icons/settings.svg'
import AvatarSvg from '@/assets/icons/avatar.svg'
import UsersSvg from '@/assets/icons/user-group.svg'
import FlagSvg from '@/assets/icons/flag.svg'
import BlockSvg from '@/assets/icons/block.svg'

import PlayerBar from '@/ym/PlayerBar.vue'
import NowPlayingOverlay from '@/ym/NowPlayingOverlay.vue'
import QueueDrawer from '@/ym/QueueDrawer.vue'
import useDialog from '@/stores/modal'
import useAuth from '@/stores/auth'
import useSearch from '@/stores/search'
import { NotifType, useToast } from '@/stores/notification'
import axios from 'axios'
import { paths } from '@/config'
import { useT } from '@/i18n'

const { t } = useT()
const router = useRouter()
const route = useRoute()
const auth = useAuth()

const drawer = ref(false)
const npOpen = ref(false)
const queueOpen = ref(false)
const scanning = ref(false)
const query = ref((route.query.q as string) || '')

// the guest account has nothing to manage
const showAccount = computed(() => !!auth.user.id && !(auth.user.roles ?? []).includes('guest'))

const items = computed(() => [
    { key: 'home', label: t('YMNav.Home'), to: { name: 'Home' }, icon: HomeSvg },
    { key: 'search', label: t('YMNav.Search'), to: { name: 'SearchView', params: { page: 'top' } }, icon: SearchSvg },
    { key: 'tracks', label: t('YMNav.Tracks'), to: { name: 'YmTracks' }, icon: HeadphonesSvg },
    { key: 'albums', label: t('YMNav.Albums'), to: { name: 'YmAlbums' }, icon: AlbumSvg },
    { key: 'artists', label: t('YMNav.Artists'), to: { name: 'YmArtists' }, icon: ArtistSvg },
    { key: 'playlists', label: t('YMNav.Playlists'), to: { name: 'PlaylistList' }, icon: PlaylistSvg },
    { key: 'downloads', label: t('YMNav.Downloads'), to: { name: 'YmDownloads' }, icon: CloudSvg },
    // admins only: the item is not rendered for anybody else
    ...(auth.is_admin
        ? [
              { key: 'users', label: t('YMNav.Users'), to: { name: 'YmUsers' }, icon: UsersSvg },
              { key: 'complaints', label: t('YMNav.Complaints'), to: { name: 'YmComplaints' }, icon: FlagSvg },
              { key: 'bans', label: t('YMNav.Bans'), to: { name: 'YmBans' }, icon: BlockSvg },
          ]
        : []),
])
// "now playing" is not a page of its own: it expands the player into the
// full-screen view with synced lyrics
const nowPlayingLabel = computed(() => t('YMNav.NowPlaying'))

function isActive(item: { to: any }): boolean {
    const name = item.to.name
    if (name === 'SearchView') return route.name === 'SearchView'
    if (name === 'PlaylistList') return route.name === 'PlaylistList' || route.name === 'PlaylistView'
    if (name === 'NowPlaying') return false
    return route.name === name
}

function openSettings() {
    try {
        useDialog().showSettingsModal()
    } catch {
        router.push({ name: 'SettingsView', params: { tab: 'appearance' } })
    }
}

function search() {
    const q = query.value.trim()
    useSearch().query = q
    router.push({ name: 'SearchView', params: { page: 'top' }, query: { q } })
}

async function scan() {
    scanning.value = true
    try {
        // a scan request never carries a body: an empty one would fail validation
        await axios.post(paths.api.scan, { full_scan: false }, { withCredentials: true })
        useToast().showNotification(t('YMNav.ScanStarted'), NotifType.Success)
    } catch {
        useToast().showNotification(t('YMNav.ScanFailed'), NotifType.Error)
    } finally {
        setTimeout(() => (scanning.value = false), 2000)
    }
}
</script>

<style lang="scss" scoped>
.ym-shell {
    display: grid;
    grid-template-columns: 15.5rem minmax(0, 1fr);
    min-height: 100vh;
    background:
        radial-gradient(60% 45% at 85% -10%, rgba(var(--nx-accent-rgb), 0.08), transparent 60%),
        radial-gradient(50% 40% at 0% 110%, rgba(var(--nx-accent-rgb), 0.08), transparent 60%),
        var(--nx-bg);
    color: #f2f2f3;
    padding-bottom: 5.25rem;
    box-sizing: border-box;
}

.ym-sidebar {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
    padding: 1.25rem 0.75rem;
    border-right: 1px solid rgba(255, 255, 255, 0.05);
    position: sticky;
    top: 0;
    height: calc(100vh - 5.25rem);
    box-sizing: border-box;
}

.ym-logo {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0 0.75rem;
    color: #fff;
    text-decoration: none;
    font-weight: 700;
    font-size: 1.1rem;
}

.ym-logo-mark {
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    background: var(--nx-accent);
    color: #fff;
    display: grid;
    place-items: center;
}

.ym-nav {
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
}

.ym-nav-item {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.6rem 0.75rem;
    border-radius: 0.6rem;
    color: #b9b9bf;
    text-decoration: none;
    font-size: 0.92rem;
    font-weight: 500;

    :deep(svg) {
        width: 1.15rem;
        height: 1.15rem;
        flex-shrink: 0;
    }

    &:hover {
        background: rgba(255, 255, 255, 0.06);
        color: #fff;
    }

    &.active {
        color: var(--nx-accent);
        background: rgba(var(--nx-accent-rgb), 0.1);
    }
}

.ym-sidebar-foot {
    margin-top: auto;
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
}

.ym-scan {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    background: none;
    border: none;
    color: #8f8f96;
    cursor: pointer;
    padding: 0.5rem 0.75rem;
    border-radius: 0.5rem;
    font-size: 0.85rem;

    :deep(svg) {
        width: 1rem;
        height: 1rem;
    }

    &:hover {
        color: #fff;
        background: rgba(255, 255, 255, 0.06);
    }

    &.active {
        color: var(--nx-accent);
    }
}

a.ym-scan {
    text-decoration: none;
}

.ym-main {
    min-width: 0;
    display: flex;
    flex-direction: column;
}

.ym-topbar {
    position: sticky;
    top: 0;
    z-index: 10;
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 1rem 2rem;
    background: rgba(13, 13, 15, 0.8);
    backdrop-filter: blur(12px);
}

.ym-burger {
    display: none;
    background: none;
    border: none;
    color: #f2f2f3;
    cursor: pointer;
}

.ym-search {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    width: min(32rem, 100%);
    background: rgba(255, 255, 255, 0.06);
    border-radius: 0.75rem;
    padding: 0.5rem 0.9rem;
    color: #8f8f96;

    :deep(svg) {
        width: 1rem;
        height: 1rem;
    }

    input {
        flex: 1;
        min-width: 0;
        background: none;
        border: none;
        outline: none;
        color: #f2f2f3;
        font-size: 0.92rem;
    }
}

.ym-content {
    flex: 1;
    padding: 0.5rem 2rem 2rem;
    min-width: 0;
}

.ym-drawer-backdrop {
    display: none;
}

@media (max-width: 900px) {
    .ym-shell {
        grid-template-columns: minmax(0, 1fr);
    }

    .ym-sidebar {
        position: fixed;
        left: 0;
        top: 0;
        bottom: 0;
        height: 100vh;
        width: 16rem;
        z-index: 50;
        background: #121214;
        transform: translateX(-100%);
        transition: transform 0.2s ease;

        &.open {
            transform: none;
        }
    }

    .ym-drawer-backdrop {
        display: block;
        position: fixed;
        inset: 0;
        background: rgba(0, 0, 0, 0.5);
        z-index: 45;
    }

    .ym-burger {
        display: grid;
        place-items: center;
    }

    .ym-topbar {
        padding: 0.75rem 1rem;
    }

    .ym-content {
        padding: 0.25rem 1rem 1.5rem;
    }
}
</style>
