<template>
    <div class="ym-page">
        <header class="ym-artist-hero">
            <div class="ym-artist-photo" :class="{ round: true }">
                <img v-if="artist?.image" :src="paths.images.artist.medium + artist.image" alt="" />
                <span v-else>{{ (artist?.name || '?').slice(0, 1) }}</span>
            </div>
            <div class="ym-artist-meta">
                <p class="ym-page-sub">{{ $t('YMArtist.Label') }}</p>
                <h1>{{ artist?.name || '…' }}</h1>
                <p class="ym-page-sub" v-if="albums.length">
                    {{ $t('YMLibrary.AlbumsCount', { n: albums.length }) }}
                </p>
            </div>
        </header>

        <div v-if="loading" class="ym-grid">
            <div v-for="i in 6" :key="i" class="ym-skeleton"></div>
        </div>

        <div v-else-if="!albums.length" class="ym-empty">{{ $t('YMArtist.NoAlbums') }}</div>

        <template v-else>
            <h2 class="ym-section-title">{{ $t('YMArtist.Albums') }}</h2>
            <div class="ym-grid ym-grid-large">
                <router-link
                    v-for="album in albums"
                    :key="album.albumhash"
                    class="ym-card"
                    :to="{ name: 'AlbumView', params: { albumhash: album.albumhash } }"
                >
                    <div class="ym-card-art">
                        <img v-if="album.image" :src="paths.images.thumb.small + album.image" alt="" loading="lazy" />
                        <span v-else class="ym-card-ph">{{ (album.title || '?').slice(0, 1) }}</span>
                    </div>
                    <span class="ym-card-title">{{ album.title }}</span>
                    <span class="ym-card-sub">{{ album.help_text || '' }}</span>
                </router-link>
            </div>
        </template>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'

import useAxios from '@/requests/useAxios'
import useArtistPageStore from '@/stores/pages/artist'
import { loadArtistAlbums } from '@/ym/sections'
import { paths } from '@/config'

/**
 * A compact artist page inside the Yandex-Music style shell: photo, name and
 * the artist's albums as large posters. Uses the same artist endpoints the
 * classic views use (no new server API).
 */
const route = useRoute()
const artist = ref<any>(null)
const albums = ref<any[]>([])
const loading = ref(true)

const artisthash = computed(() => String(route.params.hash || ''))

async function load() {
    loading.value = true
    artist.value = null
    albums.value = []
    try {
        // the page store keeps the full artist object; the lightweight
        // per-hash endpoint is the fallback when it has not been loaded yet
        const page = useArtistPageStore()
        if (page.info && page.info.artisthash === artisthash.value) {
            artist.value = page.info
        } else {
            const { data } = await useAxios({
                url: `${paths.api.artist}/${artisthash.value}`,
                method: 'GET',
            })
            artist.value = data?.artisthash ? data : data?.artist
        }
        const result = await loadArtistAlbums(artisthash.value)
        albums.value = result.items
        if (!artist.value && result.items.length) {
            artist.value = { name: result.items[0].albumartists?.[0]?.name || '' }
        }
    } catch {
        artist.value = null
    } finally {
        loading.value = false
    }
}

onMounted(load)
watch(artisthash, load)
</script>

<style lang="scss" scoped>
.ym-artist-hero {
    display: flex;
    align-items: flex-end;
    gap: 1.5rem;
    padding: 1.5rem 0 2rem;
}

.ym-artist-photo {
    width: 11rem;
    height: 11rem;
    border-radius: 50%;
    overflow: hidden;
    background: #1d1d22;
    display: grid;
    place-items: center;
    font-size: 3rem;
    color: rgba(255, 255, 255, 0.4);
    flex: none;

    img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }
}

.ym-artist-meta h1 {
    margin: 0.25rem 0;
    font-size: clamp(1.8rem, 4vw, 3rem);
}

.ym-section-title {
    font-size: 1.35rem;
    margin: 1rem 0 1rem;
}

@media (max-width: 720px) {
    .ym-artist-hero {
        flex-direction: column;
        align-items: center;
        text-align: center;
    }

    .ym-artist-photo {
        width: 7.5rem;
        height: 7.5rem;
    }
}
</style>
