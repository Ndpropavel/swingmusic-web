// Minimal browser stand-ins for component tests running on Node.
import { vi } from 'vitest'

const win = globalThis as any

if (typeof win.document === 'undefined') {
    const element = () => ({
        style: {},
        appendChild: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        querySelector: vi.fn(() => null),
        setAttribute: vi.fn(),
    })
    win.document = {
        createElement: element,
        createElementNS: element,
        createTextNode: element,
        createComment: element,
        head: element(),
        body: element(),
        querySelector: vi.fn(() => null),
        getElementById: vi.fn(() => null),
        cookie: '',
    }
}

if (typeof win.window === 'undefined') {
    win.window = {
        location: { protocol: 'http:', href: 'http://localhost/' },
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        matchMedia: vi.fn(() => ({ matches: false, addEventListener: vi.fn() })),
    }
}

if (typeof win.Audio === 'undefined') {
    win.Audio = class {
        volume = 1
        muted = false
        src = ''
        currentTime = 0
        duration = 0
        style: Record<string, string> = {}
        id = ''
        play = vi.fn(() => Promise.resolve())
        pause = vi.fn()
        load = vi.fn()
        addEventListener = vi.fn()
        removeEventListener = vi.fn()
    }
}
