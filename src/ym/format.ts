/**
 * Small formatting helpers shared by the new (Yandex Music style) UI.
 */

export function formatDuration(seconds: number | null | undefined): string {
    if (!seconds || seconds < 0 || !Number.isFinite(seconds)) return '-:--'
    const total = Math.round(seconds)
    const h = Math.floor(total / 3600)
    const m = Math.floor((total % 3600) / 60)
    const s = total % 60

    if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
    return `${m}:${String(s).padStart(2, '0')}`
}

export function formatTimeMs(ms: number): string {
    return formatDuration(ms / 1000)
}

export function artistNames(track: { artists?: { name: string }[] } | null | undefined): string {
    return (track?.artists || []).map(a => a.name).join(', ')
}

/** `2 ч 15 мин` style for long progress of downloads. */
export function formatEta(seconds: number | null | undefined): string {
    if (!seconds || seconds <= 0) return ''
    if (seconds < 60) return `${Math.ceil(seconds)} c`
    const m = Math.floor(seconds / 60)
    if (m < 60) return `${m} мин`
    return `${Math.floor(m / 60)} ч ${m % 60} мин`
}
