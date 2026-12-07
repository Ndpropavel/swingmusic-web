/**
 * Dropbox (download by link) API: POST /api/drop, GET /api/drop, GET /api/drop/<id>.
 */
import useAxios from './useAxios'

export type DropState = 'queued' | 'resolving' | 'downloading' | 'finished' | 'error'
export type DropTrackStatus = 'wait' | 'done' | 'skip' | 'error'

export interface DropTrack {
    artist: string
    title: string
    status: DropTrackStatus
    reason?: string
    detail?: string[]
    filepath?: string
}

export interface DropJob {
    id: string
    url: string
    state: DropState
    title?: string
    total: number
    done: number
    error?: string
    tracks?: DropTrack[]
    created_at?: number
    started_at?: number
    finished_at?: number
}

export async function submitDrop(url: string): Promise<DropJob> {
    const { data } = await useAxios({
        url: '/api/drop',
        method: 'POST',
        props: { url },
    })

    return data as DropJob
}

export async function getDropJob(id: string): Promise<DropJob> {
    const { data } = await useAxios({
        url: `/api/drop/${encodeURIComponent(id)}`,
        method: 'GET',
    })

    return data as DropJob
}

export async function listDropJobs(): Promise<DropJob[]> {
    const { data } = await useAxios({ url: '/api/drop', method: 'GET' })
    return (data?.jobs || []) as DropJob[]
}

/** Share of finished tracks, 0..100 (``resolving`` shows a small head start). */
export function progressPercent(job: { total: number; done: number; state: string } | null | undefined): number {
    if (!job) return 0
    if (!job.total) return job.state === 'resolving' ? 8 : 0
    return Math.min(100, Math.max(0, Math.round((job.done / job.total) * 100)))
}

export function isActive(job: DropJob | null | undefined): boolean {
    return !!job && ['queued', 'resolving', 'downloading'].includes(job.state)
}
