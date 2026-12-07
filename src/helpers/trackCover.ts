/**
 * Cover URL of a track card: the server's cover API derives the album hash
 * from the ``<albumhash>/<thumb>`` image path, so card art and track art stay
 * in sync (and get the server-side placeholder when there is no artwork).
 */
import { paths } from '@/config'

export function trackCoverPath(track: { image?: string; albumhash?: string } | null | undefined): string {
    if (!track) return ''
    if (track.image) return paths.images.thumb.small + track.image
    if (track.albumhash) return paths.images.thumb.small + `${track.albumhash}.webp`
    return ''
}

export function trackThumbPath(track: { image?: string } | null | undefined): string {
    if (!track || !track.image) return ''
    return paths.images.thumb.small + track.image
}
