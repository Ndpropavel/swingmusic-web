<template>
    <transition name="ym-queue-slide">
        <aside v-if="open" class="ym-queue" :aria-label="$t('YMQueue.Title')">
            <header class="ym-queue-head">
                <h2>{{ $t('YMQueue.Title') }}</h2>
                <button class="ym-queue-close" :aria-label="$t('YMQueue.Close')" @click="$emit('close')">✕</button>
            </header>
            <p v-if="!list.length" class="ym-queue-empty">{{ $t('YMQueue.Empty') }}</p>
            <div class="ym-queue-list">
                <div
                    v-for="(track, index) in list"
                    :key="`${track.trackhash}-${index}`"
                    class="ym-queue-item"
                    :class="{ current: index === queue.currentindex }"
                    @click="queue.play(index)"
                >
                    <span class="ym-queue-index">{{ index + 1 }}</span>
                    <span class="ym-queue-name">{{ track.title }}</span>
                    <button class="ym-queue-remove" :aria-label="$t('YMQueue.Remove')" @click.stop="remove(index)">✕</button>
                </div>
            </div>
            <footer class="ym-queue-foot">
                <button class="ym-queue-action" @click="queue.clearQueue()">{{ $t('YMQueue.Clear') }}</button>
            </footer>
        </aside>
    </transition>
</template>

<script setup lang="ts">
import { computed } from 'vue'

import useQueue from '@/stores/queue'
import useTracklist from '@/stores/queue/tracklist'

defineProps<{ open: boolean }>()
defineEmits<{ (e: 'close'): void }>()

const queue = useQueue()
const tracklist = useTracklist()
const list = computed(() => tracklist.tracklist)

function remove(index: number) {
    tracklist.removeByIndex(index)
}
</script>

<style lang="scss" scoped>
.ym-queue {
    position: fixed;
    right: 0;
    top: 0;
    bottom: 5.25rem;
    width: min(22rem, 100vw);
    z-index: 30;
    background: #141416;
    border-left: 1px solid rgba(255, 255, 255, 0.06);
    display: flex;
    flex-direction: column;
    color: #f2f2f3;
}

.ym-queue-slide-enter-active,
.ym-queue-slide-leave-active {
    transition: transform 0.2s ease;
}

.ym-queue-slide-enter-from,
.ym-queue-slide-leave-to {
    transform: translateX(100%);
}

.ym-queue-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 1rem 1.25rem;

    h2 {
        font-size: 1.05rem;
        margin: 0;
    }
}

.ym-queue-close,
.ym-queue-remove {
    background: none;
    border: none;
    color: #6f6f77;
    cursor: pointer;

    &:hover {
        color: #fff;
    }
}

.ym-queue-list {
    flex: 1;
    overflow-y: auto;
    padding: 0 0.5rem;
}

.ym-queue-item {
    display: grid;
    grid-template-columns: 1.5rem minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 0.6rem;
    border-radius: 0.5rem;
    cursor: pointer;
    font-size: 0.88rem;

    &:hover {
        background: rgba(255, 255, 255, 0.06);
    }

    &.current {
        color: var(--nx-accent);
    }
}

.ym-queue-index {
    color: #6f6f77;
    font-variant-numeric: tabular-nums;
}

.ym-queue-name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ym-queue-empty {
    color: #8f8f96;
    padding: 0 1.25rem;
}

.ym-queue-foot {
    padding: 1rem 1.25rem;
}

.ym-queue-action {
    background: rgba(255, 255, 255, 0.06);
    border: none;
    color: #d6d6da;
    padding: 0.5rem 1rem;
    border-radius: 0.6rem;
    cursor: pointer;
}
</style>
