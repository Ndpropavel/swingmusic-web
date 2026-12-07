/**
 * Which object the global "Report" dialog is open for. Set from anywhere
 * (track context menu, users list); ReportDialog in App.vue renders it.
 */
import { ref } from 'vue'

import type { ComplaintTarget } from '@/ym/moderation'

export const reportTarget = ref<ComplaintTarget | null>(null)

export function openReport(target: ComplaintTarget) {
    reportTarget.value = { ...target }
}

export function closeReport() {
    reportTarget.value = null
}
