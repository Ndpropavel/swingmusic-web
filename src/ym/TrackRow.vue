<template>
    <div
        class="ym-row"
        :class="{ playing, compact }"
        role="button"
        tabindex="0"
        @click="playTracks(source(), track)"
        @keydown.enter="playTracks(source(), track)"
        @contextmenu.prevent="showMenu"
    >
        <span v-if="!compact" class="ym-row-cover">
            <img v-if="validCover" :src="validCover" alt="" loading="lazy" @error="broken = true" />
            <span v-else class="ym-row-ph">{{ initial }}</span>
        </span>
        <span class="ym-row-title">
            <span class="ym-row-name">{{ track.title }}</span>
            <span class="ym-row-album">{{ artistNames(track) }}</span>
        </span>
        <span class="ym-row-actions">
            <button class="ym-like" :class="{ liked: liked }" :aria-label="$t('YMTrack.Like')" @click.stop="toggleLike">
                <HeartSvg />
            </button>
            <span v-if="track.explicit" class="ym-explicit">E</span>
            <span class="ym-row-duration">{{ formatDuration(track.duration) }}</span>
            <!-- touch screens have no right click -->
            <button class="ym-more" :aria-label="$t('YMTrack.More')" @click.stop="showMenu">
                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                    <circle cx="5" cy="12" r="1.8" fill="currentColor" />
                    <circle cx="12" cy="12" r="1.8" fill="currentColor" />
                    <circle cx="19" cy="12" r="1.8" fill="currentColor" />
                </svg>
            </button>
        </span>
    </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'

import HeartSvg from '@/assets/icons/heart.svg'
import { trackThumbPath } from '@/helpers/trackCover'
import { artistNames, formatDuration } from './format'
import { playTracks } from '@/helpers/playTracks'
import { favType } from '@/enums'
import { addFavorite, removeFavorite } from '@/requests/favorite'
import { showTrackContextMenu } from '@/helpers/contextMenuHandler'

const props = withDefaults(
    defineProps<{
        track: any
        context?: any[]
        playing?: boolean
        compact?: boolean
    }>(),
    { context: undefined, playing: false, compact: false }
)

const emit = defineEmits<{ (e: 'like', track: any): void }>()

const liked = ref(!!props.track?.is_favorite)
const broken = ref(false)
const validCover = computed(() => (broken.value ? '' : trackThumbPath(props.track)))
const initial = computed(() => (props.track?.title || '?').slice(0, 1).toUpperCase())

function source() {
    return props.context && props.context.length ? props.context : [props.track]
}

// right click: the regular track menu (play next, add to playlist, report...)
const menuOpen = ref(false)
function showMenu(e: MouseEvent) {
    showTrackContextMenu(e, props.track, menuOpen)
}

function toggleLike() {
    const next = !liked.value
    liked.value = next
    const request = next ? addFavorite : removeFavorite
    request(favType.track, props.track.trackhash).catch(() => {
        liked.value = !next
    })
    emit('like', props.track)
}
</script>

<style lang="scss" scoped>
.ym-row {
    display: grid;
    grid-template-columns: 2.5rem minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.75rem;
    padding: 0.35rem 0.6rem;
    border-radius: 0.6rem;
    cursor: pointer;
    color: #d6d6da;

    &.compact {
        grid-template-columns: minmax(0, 1fr) auto;
    }

    &:hover {
        background-color: rgba(255, 255, 255, 0.06);
    }

    &.playing .ym-row-name {
        color: var(--nx-accent);
    }
}

.ym-row-cover {
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 0.4rem;
    overflow: hidden;
    background: var(--nx-bg-card);

    img {
        width: 100%;
        height: 100%;
        object-fit: cover;
    }
}

.ym-row-ph {
    width: 100%;
    height: 100%;
    display: grid;
    place-items: center;
    font-weight: 700;
    color: #8b8b93;
}

.ym-row-title {
    display: flex;
    flex-direction: column;
    min-width: 0;
}

.ym-row-name,
.ym-row-album {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ym-row-name {
    font-size: 0.92rem;
    font-weight: 500;
    color: #f2f2f3;
}

.ym-row-album {
    font-size: 0.8rem;
    color: #8f8f96;
}

.ym-row-actions {
    display: flex;
    align-items: center;
    gap: 0.75rem;
}

.ym-like {
    border: none;
    background: none;
    cursor: pointer;
    color: #6f6f77;
    display: grid;
    place-items: center;
    padding: 0.2rem;

    :deep(svg) {
        width: 1rem;
        height: 1rem;
    }

    &:hover {
        color: var(--nx-accent);
    }

    &.liked {
        color: var(--nx-accent);

        :deep(svg) {
            fill: var(--nx-accent);
        }
    }
}

.ym-more {
    border: none;
    background: none;
    cursor: pointer;
    color: #6f6f77;
    display: grid;
    place-items: center;
    padding: 0.2rem;
    border-radius: 50%;
    opacity: 0;

    &:hover,
    &:focus-visible {
        color: #fff;
    }
}

.ym-row:hover .ym-more,
.ym-row:focus-within .ym-more {
    opacity: 1;
}

@media (hover: none) {
    .ym-more {
        opacity: 1;
    }
}

.ym-explicit {
    font-size: 0.6rem;
    font-weight: 700;
    border: 1px solid #6f6f77;
    color: #8f8f96;
    border-radius: 0.2rem;
    padding: 0 0.2rem;
}

.ym-row-duration {
    font-size: 0.8rem;
    color: #8f8f96;
    min-width: 2.5rem;
    text-align: right;
    font-variant-numeric: tabular-nums;
}
</style>
