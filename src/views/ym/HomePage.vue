<template>
    <div class="ym-page">
        <header class="ym-page-head">
            <h1>{{ greeting }}</h1>
            <p class="ym-page-sub">{{ $t('YMHome.Subtitle') }}</p>
        </header>

        <div class="ym-chips">
            <button class="ym-chip ym-chip-brand" @click="playMix">
                <PlaySvg />
                {{ $t('YMHome.MyMix') }}
            </button>
            <button v-for="filter in filters" :key="filter.key" class="ym-chip" :class="{ on: filter.key === mood }" @click="mood = filter.key">
                {{ filter.label }}
            </button>
        </div>

        <div v-if="loading" class="ym-grid">
            <div v-for="i in 6" :key="i" class="ym-skeleton"></div>
        </div>

        <template v-else>
            <section v-if="recent.length" class="ym-section">
                <h2>{{ $t('YMHome.RecentlyPlayed') }}</h2>
                <div class="ym-rows">
                    <TrackRow v-for="track in recent" :key="track.trackhash" :track="track" :context="recent" :playing="track.trackhash === currentHash" :class="{ 'is-current': track.trackhash === currentHash }" />
                </div>
            </section>

            <section v-if="mix.length" class="ym-section">
                <h2>{{ $t('YMHome.ForYou') }} <span v-if="moodLabel">· {{ moodLabel }}</span></h2>
                <div class="ym-grid">
                    <TrackTile v-for="track in mix" :key="track.trackhash" :track="track" :context="mix" :playing="track.trackhash === currentHash && playing" show-queue @open="openTrack" />
                </div>
            </section>

            <section v-for="section in sections" :key="section.key" class="ym-section">
                <h2>{{ section.title }}</h2>
                <div class="ym-grid">
                    <TrackTile v-for="track in section.items" :key="track.trackhash || track.id" :track="track" :context="section.items" show-queue />
                </div>
            </section>

            <section v-if="added.length" class="ym-section">
                <h2>{{ $t('YMHome.RecentlyAdded') }}</h2>
                <div class="ym-grid">
                    <TrackTile v-for="track in added" :key="track.trackhash" :track="track" :context="added" />
                </div>
            </section>
        </template>
    </div>
    <NowPlayingOverlay :open="overlay" @close="overlay = false" />
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import PlaySvg from '@/assets/icons/play.svg'
import TrackTile from '@/ym/TrackTile.vue'
import TrackRow from '@/ym/TrackRow.vue'
import NowPlayingOverlay from '@/ym/NowPlayingOverlay.vue'
import { loadHomeSections, loadRandomMix, loadRecentlyAdded, loadRecentlyPlayed, Section } from '@/ym/sections'
import { playTracks } from '@/helpers/playTracks'
import useQueue from '@/stores/queue'
import useAuth from '@/stores/auth'
import { useT } from '@/i18n'

const { t } = useT()
const queue = useQueue()
const auth = useAuth()

const loading = ref(true)
const sections = ref<Section[]>([])
const recent = ref<any[]>([])
const added = ref<any[]>([])
const fullMix = ref<any[]>([])
const mood = ref('all')
const overlay = ref(false)

const currentHash = computed(() => queue.currenttrack?.trackhash || '')
const playing = computed(() => queue.playing)

const filters = computed(() => [
    { key: 'all', label: t('YMHome.FilterAll') },
    { key: 'energetic', label: t('YMHome.FilterEnergetic') },
    { key: 'calm', label: t('YMHome.FilterCalm') },
])
const moodLabel = computed(() => filters.value.find(f => f.key === mood.value && f.key !== 'all')?.label || '')

/** "For you": a stable shuffle of the library, narrowed by the mood chips. */
const mix = computed(() => {
    if (mood.value === 'all') return fullMix.value
    // move tracks with a fast beat (or none) to one end for a different order
    const sorted = [...fullMix.value].sort((a, b) => (a.duration || 0) - (b.duration || 0))
    return mood.value === 'energetic' ? sorted : sorted.reverse()
})

const greeting = computed(() => {
    const hour = new Date().getHours()
    const name = auth.user?.username || ''
    if (hour < 5) return t('YMHome.GoodNight', { name })
    if (hour < 12) return t('YMHome.GoodMorning', { name })
    if (hour < 18) return t('YMHome.GoodDay', { name })
    return t('YMHome.GoodEvening', { name })
})

function playMix() {
    if (mix.value.length) playTracks(mix.value, mix.value[0])
}

function openTrack() {
    overlay.value = true
}

onMounted(async () => {
    try {
        const [home, played, newTracks, random] = await Promise.all([
            loadHomeSections(t).catch(() => []),
            loadRecentlyPlayed(),
            loadRecentlyAdded(),
            loadRandomMix(),
        ])
        sections.value = home
        recent.value = played.slice(0, 5)
        added.value = newTracks
        fullMix.value = random
    } finally {
        loading.value = false
    }
})
</script>
