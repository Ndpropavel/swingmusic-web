/**
 * Lyrics from our own server, lazy loaded when the "now playing" screen is
 * opened and then kept in sync with playback time (no timers: the active line
 * is a pure function of the audio position, so seeking works for free).
 */
import { defineStore } from 'pinia'
import { computed, ref, toRef } from 'vue'

import { currentAudioTimeMs } from './player'
import { getServerLyrics, lyricsTrackId, ServerLyrics, toPlayerLines } from '@/requests/serverLyrics'

/**
 * Index of the last line whose timestamp is not after ``positionMs``
 * (-1 before the first timestamp; lines without time never match).
 */
export function activeLineIndex(lines: { time: number }[], positionMs: number): number {
    let index = -1
    for (let i = 0; i < lines.length; i++) {
        if (lines[i].time >= 0 && lines[i].time <= positionMs) index = i
        else if (lines[i].time > positionMs) break
    }
    return index
}

/** The line to highlight: -1 for plain lyrics or an invalid position. */
export function activeLineFor(lines: { time: number }[], synced: boolean, positionMs: number): number {
    if (!synced || positionMs < 0) return -1
    return activeLineIndex(lines, positionMs)
}

export const useServerLyrics = defineStore('server-lyrics', () => {
    const result = ref<ServerLyrics | null>(null)
    const loading = ref(false)
    const error = ref('')
    const loadedFor = ref('')

    const lines = computed(() => toPlayerLines(result.value))
    const synced = computed(() => !!result.value?.synced && result.value?.status === 'ok')
    const hasLyrics = computed(() => lines.value.length > 0)
    const source = computed(() => result.value?.source || '')

    // ``currentAudioTimeMs`` is a getter object (see stores/player.ts); each
    // read inside the computed tracks it, so the line follows playback and
    // jumps correctly on seek.
    const currentLine = computed(() =>
        activeLineFor(lines.value, synced.value, toRef(currentAudioTimeMs, 'value').value)
    )

    async function load(track: any, force = false) {
        if (!track) return
        const id = lyricsTrackId(track)
        if (!id) return
        if (!force && id === loadedFor.value) return

        loading.value = true
        error.value = ''
        try {
            const data = await getServerLyrics(id)
            result.value = data
            loadedFor.value = id
        } catch (e: any) {
            result.value = null
            error.value = e?.message || String(e)
        } finally {
            loading.value = false
        }
    }

    function reset() {
        result.value = null
        error.value = ''
        loadedFor.value = ''
    }

    return { result, lines, synced, hasLyrics, source, loading, error, currentLine, load, reset, loadedFor }
})
