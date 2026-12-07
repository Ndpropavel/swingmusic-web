<template>
    <div class="ym-player" :class="{ empty: !track?.title, expanded }">
        <div ref="progressEl" class="ym-player-progress" @click="seekTo">
            <div class="ym-player-progress-fill" :style="{ width: progressPercent + '%' }"></div>
        </div>

        <div class="ym-player-inner">
            <div class="ym-player-track" @click="toggleExpanded">
                <div class="ym-player-cover">
                    <img v-if="cover && !broken" :src="cover" alt="" @error="broken = true" />
                    <span v-else class="ym-player-ph">{{ initial }}</span>
                </div>
                <div class="ym-player-text">
                    <span class="ym-player-title">{{ track?.title || $t('YMPlayer.NothingPlaying') }}</span>
                    <span class="ym-player-artist">{{ artistNames(track) }}</span>
                </div>
                <button
                    v-if="track?.title"
                    class="ym-like"
                    :class="{ liked }"
                    :aria-label="$t('YMTrack.Like')"
                    @click.stop="toggleLike"
                >
                    <HeartSvg />
                </button>
            </div>

            <div class="ym-player-controls">
                <button class="ym-ctl" :aria-label="$t('YMPlayer.Shuffle')" :class="{ on: shuffled }" @click="shuffle">
                    <ShuffleSvg />
                </button>
                <button class="ym-ctl" :aria-label="$t('YMPlayer.Previous')" @click="queue.playPrev()">
                    <PrevSvg />
                </button>
                <button
                    class="ym-play"
                    :class="{ playing }"
                    :aria-label="playing ? $t('YMPlayer.Pause') : $t('YMPlayer.Play')"
                    @click="togglePlay"
                >
                    <PauseSvg v-if="playing" />
                    <PlaySvg v-else />
                </button>
                <button class="ym-ctl" :aria-label="$t('YMPlayer.Next')" @click="queue.playNext()">
                    <NextSvg />
                </button>
                <button class="ym-ctl" :aria-label="$t('YMPlayer.Queue')" @click="$emit('showQueue')">
                    <QueueSvg />
                </button>
            </div>

            <div class="ym-player-right">
                <span class="ym-device" :class="{ on: castReady }" :title="$t('YMPlayer.Device')">
                    <SpeakerSvg />
                    <span class="ym-device-label">{{ deviceLabel }}</span>
                </span>
                <button class="ym-ctl" :aria-label="$t('YMPlayer.Lyrics')" @click="toggleExpanded">
                    <LyricsSvg />
                </button>
                <span class="ym-player-time">{{ formatTimeMs(position) }} / {{ formatDuration(duration) }}</span>
                <button class="ym-ctl" :aria-label="$t('YMPlayer.Volume')" @click="muted = !muted">
                    <SpeakerSvg />
                </button>
                <input
                    class="ym-player-volume"
                    type="range"
                    min="0"
                    max="100"
                    :value="muted ? 0 : Math.round(volume * 100)"
                    :aria-label="$t('YMPlayer.Volume')"
                    @input="setVolume"
                />
            </div>
        </div>
    </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'

import PlaySvg from '@/assets/icons/play.svg'
import PauseSvg from '@/assets/icons/pause.svg'
import NextSvg from '@/assets/icons/next.svg'
import PrevSvg from '@/assets/icons/previous.svg'
import ShuffleSvg from '@/assets/icons/shuffle.svg'
import QueueSvg from '@/assets/icons/queue.svg'
import LyricsSvg from '@/assets/icons/lyrics.svg'
import SpeakerSvg from '@/assets/icons/speaker.svg'
import HeartSvg from '@/assets/icons/heart.svg'

import useQueue from '@/stores/queue'
import useTracklist from '@/stores/queue/tracklist'
import { audioSource, currentAudioTimeMs } from '@/stores/player'
import { trackThumbPath } from '@/helpers/trackCover'
import { favType } from '@/enums'
import { addFavorite, removeFavorite } from '@/requests/favorite'
import { artistNames, formatDuration, formatTimeMs } from './format'

const props = withDefaults(defineProps<{ expanded?: boolean }>(), { expanded: false })
const emit = defineEmits<{ (e: 'toggle-expand'): void; (e: 'showQueue'): void }>()

const queue = useQueue()
const tracklist = useTracklist()

const position = ref(0)
const duration = ref(0)
const volume = ref(1)
const muted = ref(false)
const broken = ref(false)
const liked = ref(false)
const progressEl = ref<HTMLElement | null>(null)

const track = computed(() => queue.currenttrack as any)
const playing = computed(() => queue.playing)
const shuffled = computed(() => !!tracklist.shuffled)
const cover = computed(() => (broken.value ? '' : trackThumbPath(track.value)))
const initial = computed(() => (track.value?.title || '♪').slice(0, 1).toUpperCase())

const progressPercent = computed(() => {
    const total = duration.value || track.value?.duration || 0
    if (!total) return 0
    return Math.min(100, (position.value / 1000 / total) * 100)
})

// Output device pill: shows where sound goes; the cast picker is used when the
// browser has one, otherwise it just labels the local output.
const castReady = ref(false)
const deviceLabel = ref('This browser')
if (typeof window !== 'undefined') {
    castReady.value = !!(window as any).chrome?.cast
}

/** The <audio> element owned by the player store; state is read from it. */
function audio(): HTMLAudioElement | null {
    return audioSource.playingSource as HTMLAudioElement
}

function syncFromAudio() {
    const el = audio()
    if (!el) return
    position.value = currentAudioTimeMs.value
    duration.value = el.duration || track.value?.duration || 0
    volume.value = el.volume
    liked.value = !!track.value?.is_favorite
}

const timer = setInterval(syncFromAudio, 250)
onBeforeUnmount(() => clearInterval(timer))

function togglePlay() {
    queue.playPause()
}

function toggleLike() {
    const next = !liked.value
    liked.value = next
    const request = next ? addFavorite : removeFavorite
    request(favType.track, track.value?.trackhash).catch(() => (liked.value = !next))
}

function seekTo(event: MouseEvent) {
    const el = progressEl.value
    const el2 = audio()
    if (!el || !el2) return
    const rect = el.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    const total = el2.duration || duration.value
    if (total) el2.currentTime = ratio * total
}

function setVolume(event: Event) {
    const value = Number((event.target as HTMLInputElement).value) / 100
    const el = audio()
    muted.value = false
    volume.value = value
    if (el) el.volume = value
}

function shuffle() {
    queue.shuffleQueue()
}

function toggleExpanded() {
    emit('toggle-expand')
}

defineExpose({ syncFromAudio })
</script>

<style lang="scss" scoped>
.ym-player {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 20;
    background: rgba(11, 11, 15, 0.92);
    backdrop-filter: blur(16px);
    border-top: 1px solid var(--nx-line);
    color: var(--nx-text);
}

.ym-player-progress {
    height: 3px;
    background: rgba(255, 255, 255, 0.1);
    cursor: pointer;

    &:hover {
        height: 5px;
    }
}

.ym-player-progress-fill {
    height: 100%;
    background: var(--nx-accent);
    transition: width 0.25s linear;
}

.ym-player-inner {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
    align-items: center;
    gap: 1rem;
    padding: 0.5rem 1rem;
    height: 4.25rem;
}

.ym-player-track {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    min-width: 0;
    cursor: pointer;
}

.ym-player-cover {
    width: 3.25rem;
    height: 3.25rem;
    border-radius: 0.5rem;
    overflow: hidden;
    flex-shrink: 0;
    background: var(--nx-bg-card);
    display: grid;
    place-items: center;

    img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }
}

.ym-player-ph {
    font-weight: 700;
    color: #8b8b93;
}

.ym-player-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.ym-player-title,
.ym-player-artist {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ym-player-title {
    font-size: 0.9rem;
    font-weight: 600;
}

.ym-player-artist {
    font-size: 0.78rem;
    color: #8f8f96;
}

.ym-player-controls {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.ym-ctl {
    background: none;
    border: none;
    color: #b9b9bf;
    cursor: pointer;
    display: grid;
    place-items: center;
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    padding: 0;

    &:hover {
        color: #fff;
        background: rgba(255, 255, 255, 0.08);
    }

    &.on {
        color: var(--nx-accent);
    }

    :deep(svg) {
        width: 1rem;
        height: 1rem;
    }
}

.ym-play {
    width: 2.75rem;
    height: 2.75rem;
    border-radius: 50%;
    border: none;
    // round white pause/play button, dark glyph (nloverx Music mock)
    background: #fff;
    color: #0b0b0f;
    display: grid;
    place-items: center;
    cursor: pointer;
    box-shadow: 0 4px 16px rgba(0, 0, 0, 0.35);
    transition: transform 0.12s ease, background-color 0.15s ease;

    &:hover {
        background: #ecebff;
    }

    &:active {
        transform: scale(0.95);
    }

    :deep(svg) {
        width: 1.1rem;
        height: 1.1rem;
    }

    // pause.svg has a hard-coded light fill; the button is white, so paint it dark
    &.playing :deep(svg path) {
        fill: #0b0b0f;
    }
}

.ym-player-right {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 0.5rem;
    min-width: 0;
}

.ym-player-time {
    font-size: 0.75rem;
    color: #8f8f96;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
}

.ym-player-volume {
    width: 6rem;
    accent-color: var(--nx-accent);
}

.ym-device {
    display: inline-flex;
    align-items: center;
    gap: 0.4rem;
    height: 1.9rem;
    padding: 0 0.75rem;
    border-radius: 999px;
    border: 1px solid var(--nx-line);
    background: rgba(255, 255, 255, 0.04);
    color: #c9c5d6;
    font-size: 0.75rem;
    font-weight: 600;
    white-space: nowrap;
    max-width: 11rem;

    :deep(svg) {
        width: 0.95rem;
        height: 0.95rem;
        flex-shrink: 0;
    }

    &.on {
        border-color: rgba(var(--nx-accent-rgb), 0.55);
        color: var(--nx-accent-strong);
    }
}

.ym-device-label {
    overflow: hidden;
    text-overflow: ellipsis;
}

.ym-like {
    background: none;
    border: none;
    color: #6f6f77;
    cursor: pointer;
    display: grid;
    place-items: center;

    :deep(svg) {
        width: 1.05rem;
        height: 1.05rem;
    }

    &.liked {
        color: var(--nx-accent);

        :deep(svg) {
            fill: var(--nx-accent);
            stroke: var(--nx-accent);
        }
    }
}

@media (max-width: 900px) {
    .ym-player-inner {
        grid-template-columns: minmax(0, 1fr) auto;
        height: 3.75rem;
        padding: 0.4rem 0.75rem;
    }

    .ym-player-right .ym-player-time,
    .ym-player-volume,
    .ym-device {
        display: none;
    }

    .ym-player-cover {
        width: 2.6rem;
        height: 2.6rem;
    }

    .ym-player-controls .ym-ctl:first-child {
        display: none;
    }
}
</style>
