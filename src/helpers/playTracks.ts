/**
 * Plays a list of tracks from the new UI: the list becomes the queue and the
 * clicked track starts playing.
 */
import useQueue from '@/stores/queue'
import useTracklist from '@/stores/queue/tracklist'

export function playTracks(tracks: any[], start?: any, from?: any) {
    if (!tracks || tracks.length === 0) return

    const tracklist = useTracklist()
    const queue = useQueue()

    let index = start ? tracks.indexOf(start) : 0
    if (index < 0) index = 0

    tracklist.setNewList(tracks)
    if (from) tracklist.from = from
    queue.play(index)
}

export function addTracksToQueue(tracks: any[]) {
    if (!tracks || tracks.length === 0) return
    useTracklist().addTracks(tracks)
}
