<template>
    <div class="ym-page">
        <header class="ym-page-head">
            <h1>{{ title }}</h1>
            <p v-if="subtitle" class="ym-page-sub">{{ subtitle }}</p>
        </header>

        <div v-if="kind === 'tracks'" class="ym-chips">
            <button class="ym-chip ym-chip-brand" @click="shufflePlay">
                <ShuffleSvg />
                {{ $t('YMLibrary.Shuffle') }}
            </button>
            <span class="ym-count">{{ items.length }}</span>
        </div>

        <div v-if="loading" class="ym-grid">
            <div v-for="i in 8" :key="i" class="ym-skeleton"></div>
        </div>

        <div v-else-if="!items.length" class="ym-empty">
            {{ emptyText }}
        </div>

        <template v-else-if="kind === 'tracks'">
            <div class="ym-rows ym-rows-wide">
                <TrackRow
                    v-for="track in items"
                    :key="track.trackhash"
                    :track="track"
                    :context="items"
                    :playing="track.trackhash === currentHash"
                />
            </div>
            <button v-if="hasMore" class="ym-more" @click="loadMore">{{ $t('YMLibrary.More') }}</button>
        </template>

        <div v-else class="ym-grid ym-grid-large">
            <router-link
                v-for="item in items"
                :key="item.albumhash || item.artisthash"
                class="ym-card"
                :to="linkTo(item)"
            >
                <div class="ym-card-art" :class="{ round: kind === 'artists' }">
                    <img v-if="item.image" :src="imageOf(item)" alt="" loading="lazy" />
                    <span v-else class="ym-card-ph">{{ (item.title || item.name || '?').slice(0, 1) }}</span>
                </div>
                <span class="ym-card-title">{{ item.title || item.name }}</span>
                <span v-if="kind === 'albums'" class="ym-card-sub">{{ (item.albumartists || []).map((a: any) => a.name).join(', ') }}</span>
                <span v-else class="ym-card-sub">{{ $t('YMLibrary.AlbumsCount', { n: item.albumcount ?? 0 }) }}</span>
            </router-link>
            <button v-if="hasMore" class="ym-more" @click="loadMore">{{ $t('YMLibrary.More') }}</button>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

import ShuffleSvg from '@/assets/icons/shuffle.svg'
import TrackRow from '@/ym/TrackRow.vue'
import { loadAlbums, loadArtists, loadLibraryTracks } from '@/ym/sections'
import { playTracks } from '@/helpers/playTracks'
import useQueue from '@/stores/queue'
import { paths } from '@/config'
import { useT } from '@/i18n'

const props = defineProps<{ kind: 'tracks' | 'albums' | 'artists' }>()

const { t } = useT()
const queue = useQueue()
const items = ref<any[]>([])
const total = ref(0)
const loading = ref(true)
const pageSize = 60

const currentHash = computed(() => queue.currenttrack?.trackhash || '')
const hasMore = computed(() => items.value.length < total.value)
const title = computed(() => ({
    tracks: t('YMLibrary.MyTracks'),
    albums: t('YMLibrary.Albums'),
    artists: t('YMLibrary.Artists'),
}[props.kind]))
const subtitle = computed(() => (props.kind === 'tracks' ? '' : t('YMLibrary.Subtitle')))
const emptyText = computed(() => t('YMLibrary.Empty'))

function imageOf(item: any) {
    return paths.images.thumb.small + item.image
}

function linkTo(item: any) {
    return props.kind === 'albums'
        ? { name: 'AlbumView', params: { albumhash: item.albumhash } }
        : { name: 'YmArtist', params: { hash: item.artisthash } }
}

async function fetchPage(start: number) {
    if (props.kind === 'albums') return loadAlbums(start, pageSize)
    if (props.kind === 'artists') return loadArtists(start, pageSize)
    return loadLibraryTracks()
}

async function load() {
    loading.value = true
    items.value = []
    try {
        const page = await fetchPage(0)
        items.value = page.items
        total.value = page.total
    } finally {
        loading.value = false
    }
}

async function loadMore() {
    const page = await fetchPage(items.value.length)
    items.value = [...items.value, ...page.items]
    total.value = page.total
}

function shufflePlay() {
    if (!items.value.length) return
    const shuffled = [...items.value].sort(() => Math.random() - 0.5)
    playTracks(shuffled, shuffled[0])
}

onMounted(load)
watch(() => props.kind, load)
</script>
