/** Date/time as the moderation pages show it (browser locale, short). */
export function formatDate(ms: number | null): string {
    if (ms === null) return '—'
    const date = new Date(ms)
    if (Number.isNaN(date.getTime())) return '—'
    return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}
