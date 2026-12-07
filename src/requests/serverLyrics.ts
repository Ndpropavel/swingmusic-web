/**
 * Lyrics served by our own server (GET /api/lyrics/<track_id>).
 *
 * The client never talks to the internet for lyrics: the server reads a
 * sidecar `.lrc`, the tags, a duplicate's sidecar or Yandex Music (cached).
 */
import { paths } from '@/config'
import useAxios from './useAxios'

export interface ServerLyricsLine {
    index: number
    text: string
    time?: number | null
}

export interface ServerLyrics {
    status: 'ok' | 'not_found'
    format: 'lrc' | 'plain'
    synced: boolean
    source?: string
    copyright?: string
    lines: ServerLyricsLine[]
    reason?: string
}

/**
 * The web client's id of a track is ``<pathhash>/<filename>``: the path part of
 * ``image`` is the hash of the track's folder, the file name is the last
 * component of ``filepath``.
 */
export function lyricsTrackId(track: { image?: string; filepath?: string; trackhash?: string }): string {
    const pathhash = track.image?.split('/')[0]
    const filename = track.filepath?.split('/').pop()

    if (pathhash && filename) return `${pathhash}/${filename}`
    return track.trackhash || ''
}

export async function getServerLyrics(trackId: string): Promise<ServerLyrics> {
    // keep the structural slash, encode only what would break the URL
    // (e.g. ``?`` in an image path)
    const safeId = trackId.split('/').map(encodeURIComponent).join('/')
    const { data } = await useAxios({
        url: paths.api.lyrics + '/' + safeId,
        method: 'GET',
    })

    return data
}

/**
 * Turns the server answer into the line shape the player store uses
 * (``{time, text}``; plain lyrics get time -1 so nothing highlights).
 */
export function toPlayerLines(data: ServerLyrics | null | undefined): { time: number; text: string }[] {
    if (!data || data.status !== 'ok' || !data.lines) return []

    return data.lines.map(line => ({
        text: line.text,
        time: typeof line.time === 'number' ? line.time : -1,
    }))
}
