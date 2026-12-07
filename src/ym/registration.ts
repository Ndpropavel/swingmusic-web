/**
 * Whether self-registration is closed on this server.
 *
 * The server has no read-only "is registration open?" endpoint: the only
 * signal is `403 {error: "registration_closed"}` from POST /api/auth/register
 * (SWINGMUSIC_REGISTRATION=closed). Probing is not an option because on an
 * open server the probe would create an account. So the client remembers the
 * answer of a real attempt and hides "Create account" from then on. The flag
 * expires so that reopening registration on the server shows the link again.
 */
import { ref } from 'vue'

export const STORAGE_KEY = 'swing.registrationClosed'
export const CLOSED_TTL_MS = 24 * 60 * 60 * 1000

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

function defaultStorage(): KeyValueStorage | null {
    try {
        return typeof localStorage === 'undefined' ? null : localStorage
    } catch {
        return null
    }
}

export function readClosed(storage: KeyValueStorage | null = defaultStorage(), now = Date.now()): boolean {
    if (!storage) return false
    const since = Number(storage.getItem(STORAGE_KEY))
    if (!since) return false
    if (now - since > CLOSED_TTL_MS || since > now) {
        storage.removeItem(STORAGE_KEY)
        return false
    }
    return true
}

/** Reactive: components hide the sign-up entry points while this is true. */
export const registrationClosed = ref(readClosed())

export function markRegistrationClosed(storage: KeyValueStorage | null = defaultStorage(), now = Date.now()) {
    storage?.setItem(STORAGE_KEY, String(now))
    registrationClosed.value = true
}

export function clearRegistrationClosed(storage: KeyValueStorage | null = defaultStorage()) {
    storage?.removeItem(STORAGE_KEY)
    registrationClosed.value = false
}
