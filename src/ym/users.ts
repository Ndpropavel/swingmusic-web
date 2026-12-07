/**
 * User administration for the "Users" page (admins only).
 *
 * Server endpoints (repo: src/swingmusic/api/auth.py):
 *   GET    /auth/users            full list for admins (+ account settings)
 *   POST   /auth/profile/create   {username, password}; NOTE: the server
 *                                 ignores `roles` here for every account but
 *                                 the very first one, so a non-default role is
 *                                 applied with a follow-up update
 *   PUT    /auth/profile/update   {id, password?, roles?}
 *   DELETE /auth/profile/delete   {username}
 *
 * Errors are shown to the admin exactly as the server phrases them (`msg`).
 */
import { paths } from '@/config'
import { User } from '@/interfaces'
import useAxios from '@/requests/useAxios'
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '@/ym/emailAuth'

export const ROLES = ['user', 'curator', 'admin'] as const
export type Role = (typeof ROLES)[number]

/** The reserved account behind "continue as guest"; never managed here. */
export const GUEST_USERNAME = 'guest'

export interface UsersSettings {
    enableGuest?: boolean
    usersOnLogin?: boolean
}

export interface UsersListResponse {
    users: User[]
    settings: UsersSettings
}

export interface UsersList {
    users: User[]
    /** false when the server did not treat the caller as an admin */
    isAdminView: boolean
}

export type Result<T> = { ok: true; data: T } | { ok: false; status: number; message: string }

export interface NewUserInput {
    username: string
    password: string
    role: Role
}

export interface UserChanges {
    password?: string
    role?: Role
}

/** i18n keys under `YMUsers.Errors` for problems caught before a request. */
export type UserFormError =
    | 'UsernameRequired'
    | 'UsernameReserved'
    | 'PasswordRequired'
    | 'WeakPassword'
    | 'PasswordMismatch'

interface RawResponse {
    status: number
    data?: unknown
    error?: string
}

/** The server's own message (`msg`, or `error` as a fallback), verbatim. */
export function serverMessage(res: RawResponse): string {
    const data = res.data
    if (data && typeof data === 'object') {
        const body = data as { msg?: unknown; error?: unknown }
        if (typeof body.msg === 'string' && body.msg) return body.msg
        if (typeof body.error === 'string' && body.error) return body.error
    }
    if (typeof data === 'string' && data.trim()) return data.trim()
    if (res.status) return `HTTP ${res.status}`
    return res.error || 'Network error'
}

function fail<T>(res: RawResponse): Result<T> {
    return { ok: false, status: res.status ?? 0, message: serverMessage(res) }
}

/** The single role shown in the UI; accounts with no roles are plain users. */
export function primaryRole(roles: readonly string[] | null | undefined): Role {
    if (!roles) return 'user'
    if (roles.includes('admin')) return 'admin'
    if (roles.includes('curator')) return 'curator'
    return 'user'
}

/** Replaces the managed role and keeps any other (unknown) roles intact. */
export function rolesWith(roles: readonly string[] | null | undefined, role: Role): string[] {
    const others = (roles ?? []).filter(r => !(ROLES as readonly string[]).includes(r))
    return [...others, role]
}

export function userEmail(user: Pick<User, 'extra'>): string {
    const email = user.extra?.email
    return typeof email === 'string' ? email : ''
}

export function isGuest(user: Pick<User, 'username'>): boolean {
    return user.username.trim().toLowerCase() === GUEST_USERNAME
}

export function adminCount(users: readonly User[]): number {
    return users.filter(u => u.roles.includes('admin')).length
}

/** Mirrors the server: the last admin can neither be demoted nor deleted. */
export function isLastAdmin(user: User, users: readonly User[]): boolean {
    return user.roles.includes('admin') && adminCount(users) <= 1
}

/** Same policy the server applies to created accounts and password changes. */
export function validatePassword(password: string, confirm: string): UserFormError | null {
    if (!password) return 'PasswordRequired'
    if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) return 'WeakPassword'
    if (password !== confirm) return 'PasswordMismatch'
    return null
}

export function validateNewUser(input: NewUserInput & { confirm: string }): UserFormError | null {
    const username = input.username.trim()
    if (!username) return 'UsernameRequired'
    if (username.toLowerCase() === GUEST_USERNAME) return 'UsernameReserved'
    return validatePassword(input.password, input.confirm)
}

export async function fetchUsers(): Promise<Result<UsersList>> {
    const res = await useAxios({ url: paths.api.auth.allUsers, method: 'GET' })
    if (res.status !== 200) return fail(res)

    const body = (res.data ?? {}) as Partial<UsersListResponse>
    const users = Array.isArray(body.users) ? body.users : []
    return {
        ok: true,
        data: {
            users: users
                .filter(u => !isGuest(u))
                .map(u => ({ ...u, roles: Array.isArray(u.roles) ? u.roles : [] })),
            isAdminView: !!body.settings && Object.keys(body.settings).length > 0,
        },
    }
}

export async function updateUser(id: number, roles: readonly string[], changes: UserChanges): Promise<Result<User>> {
    const props: { id: number; password?: string; roles?: string[] } = { id }
    if (changes.password) props.password = changes.password
    if (changes.role) props.roles = rolesWith(roles, changes.role)

    const res = await useAxios({ url: paths.api.auth.updateProfile, method: 'PUT', props })
    if (res.status !== 200) return fail(res)
    return { ok: true, data: res.data as User }
}

export async function createUser(input: NewUserInput): Promise<Result<User>> {
    const username = input.username.trim()
    const res = await useAxios({
        url: paths.api.auth.addUser,
        method: 'POST',
        props: { username, password: input.password, roles: rolesWith([], input.role) },
    })
    if (res.status !== 200) return fail(res)

    // the very first account answers {user, userhome}; later ones the user itself
    const body = res.data as User | { user: User }
    const created: User = 'user' in body ? body.user : body
    created.roles = Array.isArray(created.roles) ? created.roles : []

    if (primaryRole(created.roles) === input.role) return { ok: true, data: created }

    const updated = await updateUser(created.id, created.roles, { role: input.role })
    if (!updated.ok) {
        // the account exists; report why the role did not stick
        return { ...updated, message: `${username}: ${updated.message}` }
    }
    return updated
}

export async function deleteUser(username: string): Promise<Result<string>> {
    const res = await useAxios({ url: paths.api.auth.deleteUser, method: 'DELETE', props: { username } })
    if (res.status !== 200) return fail(res)
    return { ok: true, data: serverMessage(res) }
}
