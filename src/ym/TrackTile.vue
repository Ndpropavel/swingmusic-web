<template>
    <article class="ym-tile" :class="{ playing }" @click="open">
        <div class="ym-tile-art">
            <img v-if="validCover" :src="validCover" :alt="track.title" loading="lazy" @error="broken = true" />
            <div v-else class="ym-tile-ph">{{ initial }}</div>
            <button class="ym-tile-play" :aria-label="playing ? $t('YMTile.Pause') : $t('YMTile.Play')" @click.stop="toggle">
                <PauseSvg v-if="playing" />
                <PlaySvg v-else />
            </button>
            <button
                v-if="showQueue"
                class="ym-tile-queue"
                :aria-label="$t('YMTile.AddToQueue')"
                @click.stop="addTracksToQueue([props.track])"
            >
                <PlusSvg />
            </button>
        </div>
        <div class="ym-tile-text">
            <span class="ym-tile-title">{{ track.title }}</span>
            <span class="ym-tile-sub">{{ artistNames(track) || track.album }}</span>
        </div>
    </article>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

import PlaySvg from '@/assets/icons/play.svg'
import PauseSvg from '@/assets/icons/pause.svg'
import PlusSvg from '@/assets/icons/add.svg'
import { trackCoverPath } from '@/helpers/trackCover'
import { artistNames } from './format'
import useQueue from '@/stores/queue'
import { addTracksToQueue, playTracks } from '@/helpers/playTracks'

const props = withDefaults(
    defineProps<{
        track: any
        /** extra ids to put in the queue when this tile is played */
        context?: any[]
        playing?: boolean
        showQueue?: boolean
    }>(),
    { context: undefined, playing: false, showQueue: false }
)

const emit = defineEmits<{ (e: 'open', track: any): void }>()
const queue = useQueue()
const broken = ref(false)

const validCover = computed(() => (broken.value ? '' : trackCoverPath(props.track)))
const initial = computed(() => (props.track?.title || '?').slice(0, 1).toUpperCase())

function source() {
    return props.context && props.context.length ? props.context : [props.track]
}

function open() {
    emit('open', props.track)
}

function toggle() {
    if (props.playing) {
        queue.pause()
    } else {
        playTracks(source(), props.track)
    }
}
</script>

<style lang="scss" scoped>
.ym-tile {
    display: flex;
    flex-direction: column;
    gap: 0.6rem;
    width: 100%;
    cursor: pointer;
    min-width: 0;

    &:hover .ym-tile-art,
    &:focus-within .ym-tile-art {
        background-color: #35353a;

        .ym-tile-play,
        .ym-tile-queue {
            opacity: 1;
            transform: translateY(0);
        }
    }
}

.ym-tile-art {
    position: relative;
    aspect-ratio: 1 / 1;
    width: 100%;
    border-radius: 0.75rem;
    overflow: hidden;
    background-color: var(--nx-bg-card);
    transition: background-color 0.15s ease;

    img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
    }
}

.ym-tile-ph {
    width: 100%;
    height: 100%;
    display: grid;
    place-items: center;
    font-size: 2.5rem;
    font-weight: 700;
    color: #8b8b93;
}

.ym-tile-play,
.ym-tile-queue {
    position: absolute;
    opacity: 0;
    transform: translateY(6px);
    transition:
        opacity 0.15s ease,
        transform 0.15s ease;
    border: none;
    cursor: pointer;
    color: #fff;
}

.ym-tile-play {
    right: 0.6rem;
    bottom: 0.6rem;
    width: 2.6rem;
    height: 2.6rem;
    border-radius: 50%;
    background: var(--nx-accent);
    color: #000;
    display: grid;
    place-items: center;

    :deep(svg) {
        width: 1.1rem;
        height: 1.1rem;
    }
}

.ym-tile-queue {
    top: 0.6rem;
    right: 0.6rem;
    width: 2rem;
    height: 2rem;
    border-radius: 50%;
    background: rgba(0, 0, 0, 0.55);
    display: grid;
    place-items: center;

    &:hover {
        background: rgba(0, 0, 0, 0.8);
    }

    :deep(svg) {
        width: 0.9rem;
        height: 0.9rem;
    }
}

.ym-tile-text {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.ym-tile-title {
    font-size: 0.9rem;
    font-weight: 600;
    color: #f2f2f3;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ym-tile-sub {
    font-size: 0.8rem;
    color: #8f8f96;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ym-tile.playing .ym-tile-title {
    color: var(--nx-accent);
}

@media (hover: none) {
    .ym-tile-play,
    .ym-tile-queue {
        opacity: 1;
        transform: none;
    }
}
</style>
