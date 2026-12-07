/**
 * Data loading for the Yandex-Music-style home screen and library pages.
 * Everything goes through the existing JSON endpoints.
 */
import useAxios from '@/requests/useAxios'
import { getHomePageData, getRandomTracks } from '@/requests/home'
import { getRecents } from '@/requests/home'
import { paths } from '@/config'

export interface Section {
    key: string
    title: string
    items: any[]
    /** 'track' -> tiles, 'album' -> album tiles, 'artist' -> artist circles */
    kind: 'track' | 'album' | 'artist'
}

export async function loadHomeSections(t: (key: string) => string): Promise<Section[]> {
    const data = await getHomePageData(20)

    return (data?.homepageItems || [])
        .filter((item: any) => item?.items?.length)
        .map((item: any, i: number) => ({
            key: item.path || String(i),
            title: item.title || '',
            items: item.items,
            kind: 'track' as const,
        }))
}

export async function loadRecentlyPlayed(): Promise<any[]> {
    try {
        const data = await getRecents(paths.api.home.recentlyPlayed, 12)
        return Array.isArray(data) ? data : data?.tracks || []
    } catch {
        return []
    }
}

export async function loadRecentlyAdded(): Promise<any[]> {
    try {
        const data = await getRecents(paths.api.home.recentlyAdded, 12)
        return Array.isArray(data) ? data : data?.tracks || []
    } catch {
        return []
    }
}

export async function loadRandomMix(): Promise<any[]> {
    try {
        return await getRandomTracks(30)
    } catch {
        return []
    }
}

export interface LibraryPage<T> {
    items: T[]
    total: number
}

export async function loadAlbums(start = 0, limit = 60): Promise<LibraryPage<any>> {
    // newest first; "reverse=0" would page through the alphabet from the end
    const { data } = await useAxios({
        url: paths.api.getall.albums + `?start=${start}&limit=${limit}&sortby=created_date&reverse=1`,
        method: 'GET',
    })
    return { items: data?.items || data?.albums || [], total: data?.total ?? (data?.items || []).length }
}

/** Albums of a single artist (the artist page lists them with covers). */
export async function loadArtistAlbums(artisthash: string, limit = 60): Promise<LibraryPage<any>> {
    const { data } = await useAxios({
        url: `${paths.api.artist.base}/${artisthash}/albums?limit=${limit}`,
        method: 'GET',
    })
    return { items: data?.items || data?.albums || [], total: data?.total ?? (data?.items || []).length }
}

export async function loadArtists(start = 0, limit = 60): Promise<LibraryPage<any>> {
    const { data } = await useAxios({
        url: paths.api.getall.artists + `?start=${start}&limit=${limit}&sortby=albumcount&reverse=1`,
        method: 'GET',
    })
    return { items: data?.items || data?.artists || [], total: data?.total ?? (data?.items || []).length }
}

export async function loadPlaylists(): Promise<any[]> {
    const { data } = await useAxios({
        url: paths.api.playlists.base,
        method: 'GET',
    })
    return Array.isArray(data) ? data : data?.data || data?.playlists || []
}

export async function loadFavoriteTracks(start = 0, limit = 500): Promise<LibraryPage<any>> {
    const { data } = await useAxios({
        url: paths.api.favTracks + `?start=${start}&limit=${limit}&kind=all`,
        method: 'GET',
    })
    const items = Array.isArray(data) ? data : data?.tracks || data?.items || []
    return { items, total: Array.isArray(data) ? items.length : data?.total ?? items.length }
}

/** "My tracks": the whole library in a stable order (random pages concat). */
export async function loadLibraryTracks(page = 300): Promise<LibraryPage<any>> {
    const seen: Record<string, boolean> = {}
    const items: any[] = []
    for (let i = 0; i < 20; i++) {
        const { data } = await useAxios({ url: `/track/random?limit=${page}`, method: 'GET' })
        const batch: any[] = data?.tracks || []
        if (!batch.length) break
        for (const track of batch) {
            const key = track.trackhash || track.filepath
            if (seen[key]) continue
            seen[key] = true
            items.push(track)
        }
        if (batch.length < page) break
    }
    // the random endpoint samples with replacement: stop when the library is small
    return { items, total: items.length }
}
