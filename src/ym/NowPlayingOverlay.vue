<template>
    <transition name="ym-np-fade">
        <div v-if="open" class="ym-np" :style="backgroundStyle">
            <header class="ym-np-head">
                <button class="ym-np-close" :aria-label="$t('YMNowPlaying.Close')" @click="$emit('close')">
                    <DownSvg />
                </button>
                <span class="ym-np-context">{{ fromLabel }}</span>
            </header>

            <div class="ym-np-body">
                <section class="ym-np-art-col">
                    <div class="ym-np-art">
                        <img v-if="cover" :src="cover" :alt="track.title" />
                        <div v-else class="ym-np-art-ph">{{ initial }}</div>
                    </div>
                    <div class="ym-np-meta">
                        <h1 class="ym-np-title">{{ track.title }}</h1>
                        <p class="ym-np-artists">{{ artistNames(track) }}</p>
                        <p v-if="track.album" class="ym-np-album">{{ track.album }}</p>
                    </div>
                    <div class="ym-np-controls">
                        <button class="ym-ctl" :aria-label="$t('YMPlayer.Previous')" @click="queue.playPrev()">
                            <PrevSvg />
                        </button>
                        <button class="ym-np-play" :aria-label="playing ? $t('YMPlayer.Pause') : $t('YMPlayer.Play')" @click="queue.playPause()">
                            <PauseSvg v-if="playing" />
                            <PlaySvg v-else />
                        </button>
                        <button class="ym-ctl" :aria-label="$t('YMPlayer.Next')" @click="queue.playNext()">
                            <NextSvg />
                        </button>
                        <button class="ym-like" :class="{ liked }" :aria-label="$t('YMTrack.Like')" @click="toggleLike">
                            <HeartSvg />
                        </button>
                    </div>
                </section>

                <section ref="lyricsBox" class="ym-np-lyrics" aria-live="off">
                    <div v-if="lyrics.loading" class="ym-np-lyrics-state">{{ $t('YMNowPlaying.LoadingLyrics') }}</div>
                    <div v-else-if="!lyrics.hasLyrics" class="ym-np-lyrics-state">{{ $t('YMNowPlaying.NoLyrics') }}</div>
                    <template v-else>
                        <div
                            v-for="(line, index) in lyrics.lines"
                            :key="index"
                            class="ym-np-line"
                            :class="{
                                active: lyrics.synced && index === lyrics.currentLine,
                                past: lyrics.synced && index < lyrics.currentLine,
                                clickable: lyrics.synced && line.time >= 0,
                            }"
                            :data-active="lyrics.synced && index === lyrics.currentLine ? 'true' : undefined"
                            @click="seekToLine(line)"
                        >
                            {{ line.text || ' ' }}
                        </div>
                    </template>
                </section>
            </div>
        </div>
    </transition>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'

import DownSvg from '@/assets/icons/arrow.svg'
import PlaySvg from '@/assets/icons/play.svg'
import PauseSvg from '@/assets/icons/pause.svg'
import NextSvg from '@/assets/icons/next.svg'
import PrevSvg from '@/assets/icons/previous.svg'
import HeartSvg from '@/assets/icons/heart.svg'

import useQueue from '@/stores/queue'
import { useServerLyrics } from '@/stores/serverLyrics'
import { trackThumbPath } from '@/helpers/trackCover'
import { artistNames } from './format'
import { favType } from '@/enums'
import { addFavorite, removeFavorite } from '@/requests/favorite'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ (e: 'close'): void }>()

const queue = useQueue()
const lyrics = useServerLyrics()

const lyricsBox = ref<HTMLElement | null>(null)
const liked = ref(false)

const track = computed(() => (queue.currenttrack || {}) as any)
const playing = computed(() => queue.playing)
const cover = computed(() => trackThumbPath(track.value))
const initial = computed(() => (track.value?.title || '♪').slice(0, 1).toUpperCase())
const fromLabel = computed(() => track.value?.album || '')

const backgroundStyle = computed(() => (cover.value ? { '--np-bg': `url("${cover.value}")` } : {}))

watch(
    () => [props.open, track.value?.trackhash],
    ([open, hash]) => {
        if (open && hash) lyrics.load(track.value)
        liked.value = !!track.value?.is_favorite
    },
    { immediate: true }
)

watch(
    () => lyrics.currentLine,
    () => {
        const active = lyricsBox.value?.querySelector('[data-active="true"]') as HTMLElement | null
        if (active) active.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
)

function seekToLine(line: { time: number }) {
    if (line.time >= 0) queue.seek(line.time / 1000)
}

function toggleLike() {
    const next = !liked.value
    liked.value = next
    const request = next ? addFavorite : removeFavorite
    request(favType.track, track.value?.trackhash).catch(() => (liked.value = !next))
}
</script>

<style lang="scss" scoped>
.ym-np {
    position: fixed;
    inset: 0;
    z-index: 40;
    display: flex;
    flex-direction: column;
    background: var(--nx-bg);
    color: var(--nx-text);
    overflow: hidden;

    &::before {
        content: '';
        position: absolute;
        inset: -10%;
        background:
            radial-gradient(60% 50% at 25% 30%, rgba(var(--nx-accent-rgb), 0.22), transparent 70%),
            radial-gradient(50% 40% at 80% 70%, rgba(var(--nx-accent-rgb), 0.12), transparent 70%);
        filter: blur(40px);
        pointer-events: none;
    }
}

.ym-np-fade-enter-active,
.ym-np-fade-leave-active {
    transition: transform 0.25s ease, opacity 0.25s ease;
}

.ym-np-fade-enter-from,
.ym-np-fade-leave-to {
    transform: translateY(100%);
    opacity: 0.5;
}

.ym-np-head {
    position: relative;
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 1rem 1.5rem;
}

.ym-np-close,
.ym-ctl {
    background: rgba(255, 255, 255, 0.06);
    border: none;
    color: #d6d6da;
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 50%;
    display: grid;
    place-items: center;
    cursor: pointer;

    :deep(svg) {
        width: 1.1rem;
        height: 1.1rem;
    }

    &:hover {
        background: rgba(255, 255, 255, 0.12);
        color: #fff;
    }
}

.ym-np-close :deep(svg) {
    transform: rotate(90deg);
}

.ym-np-context {
    font-size: 0.85rem;
    color: #9b9ba2;
    text-transform: uppercase;
    letter-spacing: 0.06em;
}

.ym-np-body {
    position: relative;
    flex: 1;
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr);
    gap: 4rem;
    padding: 1rem 4rem 3rem;
    min-height: 0;
    max-width: 1400px;
    width: 100%;
    margin: 0 auto;
    box-sizing: border-box;
}

.ym-np-art-col {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1.5rem;
    min-height: 0;
}

.ym-np-art {
    width: min(28rem, 60vh, 100%);
    aspect-ratio: 1 / 1;
    border-radius: 1.25rem;
    overflow: hidden;
    box-shadow: 0 25px 60px rgba(0, 0, 0, 0.5);
    background: var(--nx-bg-card);

    img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
    }
}

.ym-np-art-ph {
    width: 100%;
    height: 100%;
    display: grid;
    place-items: center;
    font-size: 5rem;
    font-weight: 700;
    color: #6f6f77;
}

.ym-np-meta {
    text-align: center;
    max-width: 36rem;
}

.ym-np-title {
    font-size: 1.6rem;
    font-weight: 700;
    margin: 0 0 0.25rem;
}

.ym-np-artists {
    margin: 0;
    color: #b9b9bf;
    font-size: 1rem;
}

.ym-np-album {
    margin: 0.25rem 0 0;
    color: #7d7d85;
    font-size: 0.85rem;
}

.ym-np-controls {
    display: flex;
    align-items: center;
    gap: 1rem;
}

.ym-np-play {
    width: 3.5rem;
    height: 3.5rem;
    border-radius: 50%;
    border: none;
    // round white pause button with a dark glyph (nloverx Music mock)
    background: #fff;
    color: #0b0b0f;
    display: grid;
    place-items: center;
    cursor: pointer;
    box-shadow: 0 6px 22px rgba(0, 0, 0, 0.4);

    &:hover {
        background: #ecebff;
    }

    :deep(svg) {
        width: 1.4rem;
        height: 1.4rem;
    }

    :deep(svg path) {
        fill: #0b0b0f;
    }
}

.ym-like {
    background: none;
    border: none;
    color: #8f8f96;
    cursor: pointer;

    :deep(svg) {
        width: 1.4rem;
        height: 1.4rem;
    }

    &.liked {
        color: var(--nx-accent);

        :deep(svg) {
            fill: var(--nx-accent);
            stroke: var(--nx-accent);
        }
    }
}

.ym-np-lyrics {
    overflow-y: auto;
    min-height: 0;
    padding: 30vh 0;
    mask-image: linear-gradient(transparent, #000 25%, #000 75%, transparent);
    -webkit-mask-image: linear-gradient(transparent, #000 25%, #000 75%, transparent);
    scrollbar-width: none;

    &::-webkit-scrollbar {
        display: none;
    }
}

.ym-np-line {
    font-size: 1.75rem;
    line-height: 1.45;
    font-weight: 700;
    padding: 0.35rem 0;
    color: #6f6f77;
    transition: color 0.2s ease, opacity 0.2s ease;

    &.clickable {
        cursor: pointer;
    }

    &.past {
        color: #9b9ba2;
    }

    &.active {
        color: var(--nx-accent);
    }
}

.ym-np-lyrics-state {
    color: #8f8f96;
    font-size: 1rem;
    padding-top: 30vh;
}

@media (max-width: 900px) {
    .ym-np-body {
        grid-template-columns: 1fr;
        grid-template-rows: auto minmax(0, 1fr);
        gap: 1.5rem;
        padding: 0.5rem 1.25rem 1.5rem;
    }

    .ym-np-art {
        width: min(18rem, 45vh);
    }

    .ym-np-title {
        font-size: 1.2rem;
    }

    .ym-np-lyrics {
        padding: 40vh 0 50vh;
    }

    .ym-np-line {
        font-size: 1.3rem;
    }
}
</style>
