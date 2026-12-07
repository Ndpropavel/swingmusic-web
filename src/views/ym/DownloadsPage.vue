<template>
    <div class="ym-page">
        <header class="ym-page-head">
            <h1>{{ $t('YMDownloads.Title') }}</h1>
            <p class="ym-page-sub">{{ $t('YMDownloads.Subtitle') }}</p>
        </header>

        <form class="ym-drop-form" @submit.prevent="submit">
            <input
                v-model="url"
                class="ym-drop-input"
                type="text"
                inputmode="url"
                autocomplete="off"
                spellcheck="false"
                :placeholder="$t('YMDownloads.Placeholder')"
                data-test="drop-url"
            />
            <button
                class="ym-chip ym-chip-brand ym-drop-submit"
                type="submit"
                :disabled="busy || !isLink"
                data-test="drop-submit"
            >
                {{ busy ? $t('YMDownloads.Submitting') : $t('YMDownloads.Download') }}
            </button>
        </form>
        <p v-if="error" class="ym-drop-error" role="alert">{{ error }}</p>

        <section v-if="activeJob" class="ym-drop-job" data-test="drop-job">
            <div class="ym-drop-job-head">
                <div class="ym-drop-job-heading">
                    <span class="ym-drop-job-title">{{ activeJob.title || linkLabel(activeJob.url) }}</span>
                    <span class="ym-drop-badge" :class="activeJob.state">{{ stateLabel(activeJob.state) }}</span>
                </div>
                <span class="ym-drop-job-count">
                    {{ activeJob.done }} / {{ activeJob.total || '?' }} {{ $t('YMDownloads.Tracks') }}
                </span>
            </div>
            <div
                class="ym-drop-progress"
                role="progressbar"
                :aria-valuenow="progressPercent(activeJob)"
                aria-valuemin="0"
                aria-valuemax="100"
            >
                <div class="ym-drop-progress-fill" :style="{ width: progressPercent(activeJob) + '%' }"></div>
            </div>
            <div class="ym-drop-job-meta">
                <span>{{ progressPercent(activeJob) }}%</span>
                <span v-if="activeJob.error" class="ym-drop-job-err">{{ activeJob.error }}</span>
            </div>
            <div v-if="activeJob.tracks?.length" class="ym-drop-tracks">
                <div v-for="(track, i) in activeJob.tracks" :key="i" class="ym-drop-track" :class="track.status">
                    <span class="ym-drop-track-icon" :aria-label="track.status">{{ statusIcon(track.status) }}</span>
                    <span class="ym-drop-track-name">
                        <span class="ym-drop-track-title">{{ track.title }}</span>
                        <span v-if="track.artist" class="ym-drop-track-artist">{{ track.artist }}</span>
                    </span>
                    <span class="ym-drop-track-reason">{{ track.reason || '' }}</span>
                </div>
            </div>
        </section>

        <section class="ym-section">
            <h2>{{ $t('YMDownloads.History') }}</h2>
            <p v-if="!jobs.length" class="ym-empty">{{ $t('YMDownloads.Empty') }}</p>
            <div v-else class="ym-drop-history">
                <div v-for="job in jobs" :key="job.id" class="ym-drop-history-row" :class="job.state">
                    <span class="ym-drop-track-icon" :aria-label="job.state">
                        {{ statusIcon(job.state === 'finished' ? 'done' : job.state === 'error' ? 'error' : 'wait') }}
                    </span>
                    <div class="ym-drop-history-text">
                        <span class="ym-drop-track-title">{{ job.title || linkLabel(job.url) }}</span>
                        <div class="ym-drop-mini-progress">
                            <div class="ym-drop-mini-fill" :style="{ width: progressPercent(job) + '%' }"></div>
                        </div>
                    </div>
                    <span class="ym-drop-history-meta">{{ stateLabel(job.state) }} · {{ job.done }}/{{ job.total || '?' }}</span>
                </div>
            </div>
        </section>
    </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

import { DropJob, getDropJob, isActive, listDropJobs, progressPercent, submitDrop } from '@/requests/drop'
import { useT } from '@/i18n'

const { t } = useT()
const url = ref('')
const busy = ref(false)
const error = ref('')
const jobs = ref<DropJob[]>([])
const activeJob = ref<DropJob | null>(null)

let timer: ReturnType<typeof setTimeout> | null = null

/** http(s) links and bare hosts (`music.yandex.ru/album/1`) both pass */
const isLink = computed(() => /^(https?:\/\/)?[\w-]+(\.[\w-]+)+[^\s]*$/.test(url.value.trim()))

function stateLabel(state: string): string {
    return t(`YMDownloads.States.${state}`)
}

function statusIcon(status: string): string {
    return { done: '✓', skip: '⏭', error: '✕', wait: '…' }[status] || '•'
}

function linkLabel(link: string): string {
    try {
        const parsed = new URL(link)
        return parsed.hostname + parsed.pathname
    } catch {
        return link
    }
}

async function refresh() {
    const list = await listDropJobs().catch(() => [] as DropJob[])
    jobs.value = list
    const active = list.find(isActive)
    if (active) {
        activeJob.value = await getDropJob(active.id).catch(() => active)
    } else if (activeJob.value && isActive(activeJob.value)) {
        // the job we were watching has finished: reload it once for the final state
        activeJob.value = await getDropJob(activeJob.value.id).catch(() => activeJob.value)
    }
    schedule(activeJob.value && isActive(activeJob.value) ? 1000 : 5000)
}

function schedule(delay: number) {
    if (timer) clearTimeout(timer)
    timer = setTimeout(refresh, delay)
}

async function submit() {
    const link = url.value.trim()
    if (!link) return
    if (!isLink.value) {
        error.value = t('YMDownloads.NeedLink')
        return
    }
    busy.value = true
    error.value = ''
    try {
        const job = await submitDrop(link)
        if (!job?.id && (job as any)?.error) throw new Error((job as any).error)
        url.value = ''
        activeJob.value = { ...job, id: job.id } as DropJob
        await refresh()
    } catch (e: any) {
        error.value = e?.response?.data?.error || e?.message || t('YMDownloads.SubmitError')
    } finally {
        busy.value = false
    }
}

onMounted(refresh)
onBeforeUnmount(() => {
    if (timer) clearTimeout(timer)
})
</script>

<style lang="scss" scoped>
.ym-drop-form {
    display: flex;
    gap: 0.75rem;
    margin: 1rem 0 1.5rem;
    max-width: 48rem;
}

.ym-drop-input {
    flex: 1;
    min-width: 0;
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid var(--nx-line);
    border-radius: 999px;
    color: var(--nx-text);
    padding: 0.8rem 1.15rem;
    font-size: 0.95rem;
    outline: none;
    transition: border-color 0.15s ease, box-shadow 0.15s ease;

    &::placeholder {
        color: var(--nx-text-dim);
    }

    &:focus {
        border-color: var(--nx-accent);
        box-shadow: 0 0 0 3px rgba(var(--nx-accent-rgb), 0.22);
    }
}

.ym-drop-submit {
    padding: 0 1.4rem;
    border-radius: 999px;
}

.ym-drop-error {
    color: var(--nx-danger);
    margin: 0 0 1rem;
}

.ym-drop-job {
    background: linear-gradient(180deg, rgba(var(--nx-accent-rgb), 0.12), var(--nx-bg-card) 60%);
    border: 1px solid rgba(var(--nx-accent-rgb), 0.25);
    border-radius: 1.1rem;
    padding: 1.25rem;
    margin-bottom: 2rem;
}

.ym-drop-job-head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
    margin-bottom: 0.75rem;
}

.ym-drop-job-heading {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    min-width: 0;
}

.ym-drop-job-title {
    font-weight: 700;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.ym-drop-badge {
    flex-shrink: 0;
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.04em;
    padding: 0.2rem 0.55rem;
    border-radius: 999px;
    background: rgba(var(--nx-accent-rgb), 0.18);
    color: var(--nx-accent-strong);

    &.finished {
        background: rgba(94, 247, 132, 0.14);
        color: var(--nx-ok);
    }

    &.error {
        background: rgba(255, 107, 107, 0.14);
        color: var(--nx-danger);
    }
}

.ym-drop-job-count {
    color: var(--nx-text-dim);
    font-size: 0.85rem;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
}

.ym-drop-progress {
    height: 6px;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.08);
    overflow: hidden;
}

.ym-drop-progress-fill {
    height: 100%;
    border-radius: 3px;
    background: linear-gradient(90deg, var(--nx-accent), var(--nx-accent-strong));
    transition: width 0.4s ease;
}

.ym-drop-job-meta {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    color: var(--nx-text-dim);
    font-size: 0.8rem;
    margin: 0.5rem 0 1rem;
}

.ym-drop-job-err {
    color: var(--nx-danger);
}

.ym-drop-tracks {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    max-height: 28rem;
    overflow-y: auto;
}

.ym-drop-track {
    display: grid;
    grid-template-columns: 1.5rem minmax(0, 1fr) auto;
    gap: 0.5rem;
    align-items: center;
    padding: 0.4rem 0.6rem;
    border-radius: 0.5rem;
    font-size: 0.88rem;
    color: #d6d3de;

    &.done .ym-drop-track-icon {
        color: var(--nx-ok);
    }

    &.skip .ym-drop-track-icon {
        color: #9b97a6;
    }

    &.error .ym-drop-track-icon {
        color: var(--nx-danger);
    }
}

.ym-drop-track-icon {
    display: grid;
    place-items: center;
    font-weight: 700;
}

.ym-drop-track-name {
    display: flex;
    gap: 0.4rem;
    min-width: 0;
}

.ym-drop-track-title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    min-width: 0;
}

.ym-drop-track-artist {
    color: var(--nx-text-dim);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex-shrink: 1;
}

.ym-drop-track-reason {
    color: var(--nx-text-dim);
    font-size: 0.78rem;
    white-space: nowrap;
}

.ym-drop-history {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
}

.ym-drop-history-row {
    display: grid;
    grid-template-columns: 1.5rem minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.75rem;
    padding: 0.6rem 0.85rem;
    border-radius: 0.75rem;
    background: rgba(255, 255, 255, 0.03);

    &.finished .ym-drop-track-icon {
        color: var(--nx-ok);
    }

    &.error .ym-drop-track-icon {
        color: var(--nx-danger);
    }
}

.ym-drop-history-text {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    min-width: 0;
}

.ym-drop-mini-progress {
    height: 3px;
    border-radius: 2px;
    background: rgba(255, 255, 255, 0.08);
    overflow: hidden;
}

.ym-drop-mini-fill {
    height: 100%;
    background: var(--nx-accent);
    transition: width 0.4s ease;
}

.ym-drop-history-meta {
    color: var(--nx-text-dim);
    font-size: 0.8rem;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
}

@media (max-width: 700px) {
    .ym-drop-form {
        flex-direction: column;
    }

    .ym-drop-track {
        grid-template-columns: 1.5rem minmax(0, 1fr);
    }

    .ym-drop-track-reason {
        grid-column: 2;
        white-space: normal;
    }

    .ym-drop-job-head {
        flex-direction: column;
    }
}
</style>
