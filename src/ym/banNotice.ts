/**
 * "This account is banned" state for the login screen.
 *
 * Kept free of request imports so that useAxios can raise it too (a banned
 * account's old session gets `403 {error: "banned"}` on any request).
 */
import { ref } from 'vue'

/** What the login screen shows after `403 {error: "banned"}`. */
export interface BanNotice {
    /** the server's message, verbatim (it names the reason and the term) */
    message: string
    reason: string
    /** epoch ms; null = permanent or unknown */
    until: number | null
    /** what was typed into the login form; pre-fills the appeal */
    login: string
}

type Json = Record<string, unknown>

function isObject(value: unknown): value is Json {
    return !!value && typeof value === 'object' && !Array.isArray(value)
}

function str(value: unknown): string {
    return typeof value === 'string' ? value : ''
}

/** Accepts unix seconds, milliseconds or an ISO string. */
export function toMillis(value: unknown): number | null {
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        return value < 1e12 ? value * 1000 : value
    }
    if (typeof value === 'string' && value.trim()) {
        const asNumber = Number(value)
        if (Number.isFinite(asNumber)) return toMillis(asNumber)
        const parsed = Date.parse(value)
        return Number.isNaN(parsed) ? null : parsed
    }
    return null
}

export function isBannedResponse(res: { status?: number; data?: unknown }): boolean {
    return res.status === 403 && isObject(res.data) && res.data.error === 'banned'
}

export function toBanNotice(data: unknown, login = ''): BanNotice {
    const body = isObject(data) ? data : {}
    const ban = isObject(body.ban) ? body.ban : body
    return {
        message: str(body.msg) || str(body.message),
        reason: str(ban.reason),
        until: toMillis(ban.until),
        login,
    }
}

/** Reactive: the login modal swaps in the "account banned" notice while set. */
export const banNotice = ref<BanNotice | null>(null)

/** Returns true (and raises the notice) when `res` is a "banned" refusal. */
export function catchBanned(res: { status?: number; data?: unknown }, login = ''): boolean {
    if (!isBannedResponse(res)) return false
    banNotice.value = toBanNotice(res.data, login || banNotice.value?.login || '')
    return true
}

export function clearBanNotice() {
    banNotice.value = null
}
