/**
 * Account bans, complaints and ban appeals.
 *
 * Server endpoints (repo: own-server, see /opt/musicapp/task-bans-complaints.md):
 *   POST /api/admin/users/<username>/ban     {reason, until: ISO | null}
 *   POST /api/admin/users/<username>/unban
 *   GET  /api/admin/users/bans               active bans
 *   POST /api/complaints                     {target_type, target_id, reason, details?}
 *   GET  /api/complaints/mine                {items, total} (paged)
 *   GET  /api/admin/complaints?status=open|appeal&limit&offset  (no status = all)
 *   POST /api/admin/complaints/<id>/resolve  {action, note?, ban_until?} -> {complaint, ...}
 *   POST /api/complaints/appeal              {username | email, reason}; no JWT, always 202
 *   login of a banned account -> 403 {msg, error: "banned"}
 *
 * The server was written in parallel with this client, so list responses are
 * read defensively (bare array or {bans|complaints|items: [...]}) and times
 * may come as unix seconds, milliseconds or ISO strings.
 * The login-screen part (403 banned) lives in banNotice.ts.
 * Errors are shown exactly as the server phrases them (`msg`).
 */
import { User } from '@/interfaces'
import useAxios from '@/requests/useAxios'
import { toMillis } from '@/ym/banNotice'
import { Result, serverMessage } from '@/ym/users'

export const moderationPaths = {
    ban: (username: string) => `/api/admin/users/${encodeURIComponent(username)}/ban`,
    unban: (username: string) => `/api/admin/users/${encodeURIComponent(username)}/unban`,
    bans: '/api/admin/users/bans',
    complaints: '/api/complaints',
    myComplaints: '/api/complaints/mine',
    appeal: '/api/complaints/appeal',
    adminComplaints: '/api/admin/complaints',
    resolve: (id: number) => `/api/admin/complaints/${id}/resolve`,
}

// ---------------------------------------------------------------- bans

/** Preset ban lengths offered in the UI; `forever` sends `until: null`. */
export const BAN_DURATIONS = ['1d', '7d', '30d', 'forever'] as const
export type BanDuration = (typeof BAN_DURATIONS)[number]

const DAY_MS = 24 * 60 * 60 * 1000
const DURATION_DAYS: Record<Exclude<BanDuration, 'forever'>, number> = { '1d': 1, '7d': 7, '30d': 30 }

export const MAX_REASON_LENGTH = 500
export const MAX_DETAILS_LENGTH = 2000

/** ISO end of a ban starting `now`, or null for a permanent one. */
export function banUntil(duration: BanDuration, now = Date.now()): string | null {
    if (duration === 'forever') return null
    return new Date(now + DURATION_DAYS[duration] * DAY_MS).toISOString()
}

/** A ban as the client uses it; times are epoch milliseconds. */
export interface Ban {
    username: string
    reason: string
    /** null = permanent */
    until: number | null
    by: string
    at: number | null
}

type Json = Record<string, unknown>

function isObject(value: unknown): value is Json {
    return !!value && typeof value === 'object' && !Array.isArray(value)
}

function str(value: unknown): string {
    if (typeof value === 'string') return value
    if (typeof value === 'number') return String(value)
    return ''
}

/** `extra` may arrive as a JSON string from older rows. */
export function userExtra(user: Pick<User, 'extra'>): Json {
    const extra: unknown = user.extra
    if (isObject(extra)) return extra
    if (typeof extra === 'string') {
        try {
            const parsed: unknown = JSON.parse(extra)
            return isObject(parsed) ? parsed : {}
        } catch {
            return {}
        }
    }
    return {}
}

/** Reads one ban record; `username` is the fallback when the record has none. */
export function toBan(raw: unknown, username = ''): Ban | null {
    if (!isObject(raw)) return null
    // either {username, reason, ...} or {username, banned: {reason, ...}}
    const inner = isObject(raw.banned) ? raw.banned : isObject(raw.ban) ? raw.ban : raw
    const name = str(raw.username) || str(inner.username) || username
    if (!name) return null
    return {
        username: name,
        reason: str(inner.reason),
        until: toMillis(inner.until),
        by: str(inner.by) || str(inner.banned_by),
        at: toMillis(inner.at ?? inner.banned_at ?? inner.created_at),
    }
}

export function isBanActive(ban: Pick<Ban, 'until'> | null | undefined, now = Date.now()): boolean {
    if (!ban) return false
    return ban.until === null || ban.until > now
}

/** The active ban stored on the user (`extra.banned`), if any. */
export function userBan(user: Pick<User, 'username' | 'extra'>, now = Date.now()): Ban | null {
    const ban = toBan(userExtra(user).banned, user.username)
    return isBanActive(ban, now) ? ban : null
}

function listFrom(data: unknown, ...keys: string[]): unknown[] {
    if (Array.isArray(data)) return data
    if (isObject(data)) {
        for (const key of keys) {
            const value = data[key]
            if (Array.isArray(value)) return value
        }
    }
    return []
}

interface RawResponse {
    status: number
    data?: unknown
    error?: string
}

function fail<T>(res: RawResponse): Result<T> {
    return { ok: false, status: res.status ?? 0, message: serverMessage(res) }
}

/** `msg` of a successful answer, or '' (the UI then uses its own text). */
function successMessage(res: RawResponse): string {
    return isObject(res.data) ? str(res.data.msg) : ''
}

function ok2xx(res: RawResponse): boolean {
    return res.status >= 200 && res.status < 300
}

export async function fetchBans(now = Date.now()): Promise<Result<Ban[]>> {
    const res = await useAxios({ url: moderationPaths.bans, method: 'GET' })
    if (!ok2xx(res)) return fail(res)

    const raw = listFrom(res.data, 'bans', 'items', 'users')
    const bans = raw.map(item => toBan(item)).filter((b): b is Ban => !!b && isBanActive(b, now))
    return { ok: true, data: bans }
}

export interface BanInput {
    reason: string
    duration: BanDuration
}

export async function banUser(username: string, input: BanInput, now = Date.now()): Promise<Result<string>> {
    const res = await useAxios({
        url: moderationPaths.ban(username),
        method: 'POST',
        props: { reason: input.reason.trim(), until: banUntil(input.duration, now) },
    })
    if (!ok2xx(res)) return fail(res)
    return { ok: true, data: successMessage(res) }
}

export async function unbanUser(username: string): Promise<Result<string>> {
    const res = await useAxios({ url: moderationPaths.unban(username), method: 'POST' })
    if (!ok2xx(res)) return fail(res)
    return { ok: true, data: successMessage(res) }
}

// ---------------------------------------------------------------- complaints

export const COMPLAINT_TARGETS = ['user', 'track'] as const
export type ComplaintTargetType = (typeof COMPLAINT_TARGETS)[number]

/** The server's list (api/moderation.py REASONS); anything else is refused with 400. */
export const COMPLAINT_REASONS = ['spam', 'abuse', 'harassment', 'copyright', 'inappropriate', 'impersonation', 'other'] as const
export type ComplaintReason = (typeof COMPLAINT_REASONS)[number]

export const COMPLAINT_STATUSES = ['open', 'appeal', 'resolved', 'rejected'] as const
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number]

/** Tabs of the admin page; `all` is a filter, not a status. */
export const COMPLAINT_FILTERS = ['open', 'appeal', 'all'] as const
export type ComplaintFilter = (typeof COMPLAINT_FILTERS)[number]

export const RESOLVE_ACTIONS = ['ban', 'unban', 'reject', 'dismiss'] as const
export type ResolveAction = (typeof RESOLVE_ACTIONS)[number]

export interface ComplaintTarget {
    type: ComplaintTargetType
    /** username for users, trackhash for tracks */
    id: string
    /** what the reporter sees in the dialog (track title, user name) */
    label: string
}

export interface Complaint {
    id: number
    /** reporter's username when the server sends it, otherwise "#<id>" */
    reporter: string
    /** 'appeal' for ban appeals, otherwise a ComplaintTargetType (or a type this client does not know) */
    targetType: string
    targetId: string
    reason: string
    details: string
    /** kept as sent: the server may add statuses this client does not know */
    status: string
    createdAt: number | null
    updatedAt: number | null
    resolution: string
    resolvedBy: string
}

/** The reason the server stores on ban appeals; the appellant's text is in `details`. */
export const APPEAL_REASON = 'appeal'

/**
 * Pending appeals have status "appeal"; once decided they become
 * resolved/rejected and are recognised by their reason.
 */
export function isAppeal(complaint: Pick<Complaint, 'status' | 'targetType' | 'reason'>): boolean {
    return complaint.status === 'appeal' || complaint.targetType === 'appeal' || complaint.reason === APPEAL_REASON
}

/** Open complaints and pending appeals can still be acted upon. */
export function isPending(complaint: Pick<Complaint, 'status'>): boolean {
    return complaint.status === 'open' || complaint.status === 'appeal'
}

export function toComplaint(raw: unknown): Complaint | null {
    if (!isObject(raw)) return null
    const id = Number(raw.id)
    if (!Number.isInteger(id)) return null

    const reporterId = str(raw.reporter_id)
    const reporter =
        str(raw.reporter) ||
        str(raw.reporter_username) ||
        (isObject(raw.reporter) ? str(raw.reporter.username) : '') ||
        (reporterId ? `#${reporterId}` : '')

    return {
        id,
        reporter,
        targetType: str(raw.target_type),
        targetId: str(raw.target_id),
        reason: str(raw.reason),
        details: str(raw.details),
        status: str(raw.status) || 'open',
        createdAt: toMillis(raw.created_at),
        updatedAt: toMillis(raw.updated_at),
        resolution: str(raw.resolution),
        resolvedBy: str(raw.resolved_by),
    }
}

export interface ComplaintPage {
    items: Complaint[]
    /** total matching on the server when it says so, else null */
    total: number | null
}

function toComplaintPage(data: unknown): ComplaintPage {
    const items = listFrom(data, 'complaints', 'items')
        .map(toComplaint)
        .filter((c): c is Complaint => !!c)
    const total = isObject(data) && typeof data.total === 'number' ? data.total : null
    return { items, total }
}

export interface NewComplaint {
    target: Pick<ComplaintTarget, 'type' | 'id'>
    reason: ComplaintReason | ''
    details: string
}

/** i18n keys under `YMModeration.Errors` for problems caught before a request. */
export type ModerationFormError = 'ReasonRequired' | 'ReasonTooLong' | 'DetailsTooLong' | 'LoginRequired'

export function validateComplaint(input: NewComplaint): ModerationFormError | null {
    if (!input.reason) return 'ReasonRequired'
    if (input.details.length > MAX_DETAILS_LENGTH) return 'DetailsTooLong'
    return null
}

export function validateReason(reason: string): ModerationFormError | null {
    const text = reason.trim()
    if (!text) return 'ReasonRequired'
    if (text.length > MAX_REASON_LENGTH) return 'ReasonTooLong'
    return null
}

export async function sendComplaint(input: NewComplaint): Promise<Result<Complaint | null>> {
    const details = input.details.trim()
    const res = await useAxios({
        url: moderationPaths.complaints,
        method: 'POST',
        props: {
            target_type: input.target.type,
            target_id: input.target.id,
            reason: input.reason,
            ...(details ? { details } : {}),
        },
    })
    if (!ok2xx(res)) return fail(res)
    const body = isObject(res.data) && isObject(res.data.complaint) ? res.data.complaint : res.data
    return { ok: true, data: toComplaint(body) }
}

/** The server caps a page at 500; nobody files that many reports. */
export const MY_COMPLAINTS_LIMIT = 500

export async function fetchMyComplaints(): Promise<Result<Complaint[]>> {
    const res = await useAxios({ url: `${moderationPaths.myComplaints}?limit=${MY_COMPLAINTS_LIMIT}`, method: 'GET' })
    if (!ok2xx(res)) return fail(res)
    return { ok: true, data: toComplaintPage(res.data).items }
}

export const COMPLAINTS_PAGE_SIZE = 50

export async function fetchComplaints(
    filter: ComplaintFilter,
    offset = 0,
    limit = COMPLAINTS_PAGE_SIZE
): Promise<Result<ComplaintPage>> {
    // the server has no "all" status: no filter means all
    const query = new URLSearchParams({ ...(filter === 'all' ? {} : { status: filter }), limit: String(limit), offset: String(offset) })
    const res = await useAxios({ url: `${moderationPaths.adminComplaints}?${query}`, method: 'GET' })
    if (!ok2xx(res)) return fail(res)
    return { ok: true, data: toComplaintPage(res.data) }
}

/** An admin's pending decision on a complaint (opens the resolve dialog). */
export interface ResolveRequest {
    complaint: Complaint
    action: ResolveAction
}

/** Which actions make sense for a complaint, in button order. */
export function availableActions(complaint: Pick<Complaint, 'status' | 'targetType' | 'reason'>): ResolveAction[] {
    if (!isPending(complaint)) return []
    // an appeal: lift the ban, keep it, or close it without an answer
    if (isAppeal(complaint)) return ['unban', 'reject', 'dismiss']
    // only accounts can be banned; a track complaint is rejected or closed
    return complaint.targetType === 'user' ? ['ban', 'reject', 'dismiss'] : ['reject', 'dismiss']
}

export interface Resolution {
    action: ResolveAction
    note?: string
    /** only for `ban` */
    banDuration?: BanDuration
}

export async function resolveComplaint(id: number, resolution: Resolution, now = Date.now()): Promise<Result<Complaint | null>> {
    const props: { action: ResolveAction; note?: string; ban_until?: string | null } = { action: resolution.action }
    const note = resolution.note?.trim()
    if (note) props.note = note
    if (resolution.action === 'ban') props.ban_until = banUntil(resolution.banDuration ?? 'forever', now)

    const res = await useAxios({ url: moderationPaths.resolve(id), method: 'POST', props })
    if (!ok2xx(res)) return fail(res)
    const body = isObject(res.data) && isObject(res.data.complaint) ? res.data.complaint : res.data
    return { ok: true, data: toComplaint(body) }
}

// ---------------------------------------------------------------- appeal & login

export interface AppealInput {
    login: string
    reason: string
}

export function validateAppeal(input: AppealInput): ModerationFormError | null {
    if (!input.login.trim()) return 'LoginRequired'
    return validateReason(input.reason)
}

/** What the login form had: an e-mail goes as `email`, anything else as `username`. */
export function appealBody(input: AppealInput): { username: string } | { email: string } {
    const login = input.login.trim()
    return login.includes('@') ? { email: login } : { username: login }
}

/** The server answers 202 whether or not the account exists or is banned. */
export async function sendAppeal(input: AppealInput): Promise<Result<null>> {
    const res = await useAxios({
        url: moderationPaths.appeal,
        method: 'POST',
        props: { ...appealBody(input), reason: input.reason.trim() },
    })
    if (!ok2xx(res)) return fail(res)
    return { ok: true, data: null }
}
