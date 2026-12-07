import { User } from '@/interfaces'
import useModal from '@/stores/modal'
import { defineStore } from 'pinia'

import {
    addGuestUser,
    addNewUser,
    deleteUser,
    getLoggedInUser,
    loginUser,
    loginWithEmail,
    registerAccount,
    logoutUser,
    removeUserImage,
    updateUserImage,
    updateUserProfile,
} from '@/requests/auth'
import { NotifType, useToast } from '@/stores/notification'
import { useT } from '@/i18n'
import { EmailAuthError, serverErrorKey } from '@/ym/emailAuth'
import { clearRegistrationClosed, markRegistrationClosed } from '@/ym/registration'
import { catchBanned, clearBanNotice } from '@/ym/banNotice'

const { t } = useT()
const MAX_IMAGE_BYTES = 5 * 1024 * 1024


export default defineStore('authStore', {
    state: () => ({
        user: {} as User,
    }),
    actions: {
        async getLoggedInUser() {
            const res = await getLoggedInUser()
            if (res.status === 200) {
                this.setUser(res.data)
            }
        },
        setUser(user: User) {
            this.user = user
        },
        // toast helpers
        showToast(msg: string, type: NotifType) {
            const toast = useToast()
            toast.showNotification(msg, type)
        },
        showSuccess(msg: string) {
            this.showToast(msg, NotifType.Success)
        },
        showError(msg: string) {
            this.showToast(msg, NotifType.Error)
        },
        showGenericError() {
            this.showError(t("Common.NotificationError"))
        },
        showResMsgOrGenericError(res: any) {
            if (res.data?.msg) {
                this.showError(res.data.msg)
            } else {
                this.showGenericError()
            }
        },
        // auth actions
        async login(username: string, password: string) {
            const res = await loginUser(username, password)
            const modal = useModal()

            if (res.status === 200) {
                clearBanNotice()
                this.showSuccess(res.data.msg)
                modal.hideModal()
                window.location.reload()
            } else if (!catchBanned(res, username)) {
                // a ban is explained in the login modal itself, not in a toast
                this.showResMsgOrGenericError(res)
            }
        },
        /** Returns null on success, otherwise the error key for the form. */
        async loginWithEmail(email: string, password: string): Promise<EmailAuthError | null> {
            const res = await loginWithEmail(email, password)
            if (res.status !== 200) {
                if (catchBanned(res, email.trim())) return 'Banned'
                return serverErrorKey(res)
            }
            clearBanNotice()

            this.showSuccess(res.data.msg)
            useModal().hideModal()
            window.location.reload()
            return null
        },
        async register(email: string, password: string, username = ''): Promise<EmailAuthError | null> {
            const res = await registerAccount(email, password, username)
            if (res.status !== 201) {
                const error = serverErrorKey(res)
                // remembered so the login screen stops offering "Create account"
                if (error === 'RegistrationClosed') markRegistrationClosed()
                return error
            }
            clearRegistrationClosed()

            this.showSuccess(t('EmailAuth.Registered'))
            useModal().hideModal()
            window.location.reload()
            return null
        },
        async logout() {
            await logoutUser()
            window.location.reload()
        },
        async addNewUser(user: { [key: string]: any }) {
            const res = await addNewUser(user)

            if (res.status === 200) {
                this.showSuccess(t('Stores.Auth.UserAddedSucc'))

                return res.data as User
            }

            this.showResMsgOrGenericError(res)
            return false
        },
        async addGuestUser() {
            const res = await addGuestUser()
            if (res.status === 200) {
                this.showSuccess(t('Stores.Auth.GuestUserAdded'))
                return true
            }

            this.showResMsgOrGenericError(res)
            return false
        },
        async updateProfile(user: { [key: string]: any }) {
            const res = await updateUserProfile(user)

            if (res.status === 200) {
                // if we're updating self, update the user object
                // NOTE: self update won't have an id
                // When updating self from accounts, the id == this.user.id
                if (!user.id || user.id === this.user.id) {
                    this.user = res.data
                }
                this.showSuccess(t('Stores.Auth.ProfileUpdated'))
                return true
            }

            this.showResMsgOrGenericError(res)
            return false
        },
        async updateImage(image: File) {
            if (image.size > MAX_IMAGE_BYTES) {
                this.showError(t('Profile.ImageTooLarge'))
                return false
            }

            const res = await updateUserImage(image)

            if (res.status === 200) {
                // the server saves the file after it answers
                this.user = { ...res.data, image: URL.createObjectURL(image) }
                return true
            }

            this.showResMsgOrGenericError(res)
            return false
        },
        async removeImage() {
            const res = await removeUserImage()

            if (res.status === 200) {
                this.user = res.data
                return true
            }

            this.showResMsgOrGenericError(res)
            return false
        },
        async deleteUser(username: string) {
            const res = await deleteUser(username)

            if (res.status === 200) {
                this.showSuccess(t('Stores.Auth.UserDeleted', {user: username}))
                return true
            }

            this.showResMsgOrGenericError(res)
            return false
        },
    },
    getters: {
        is_admin(): boolean {
            if (!this.user.roles) {
                return false
            }
            return this.user.roles.includes('admin')
        },
    },
})
