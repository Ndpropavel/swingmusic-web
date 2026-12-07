/* @vitest-environment node */
/**
 * SSR smoke check of the *built* bundle (temporary sandbox tool, not committed).
 * Fills window/document with getters that throw, so any module that touches
 * the DOM at import time shows up in the stack trace.
 */
import { it, expect } from 'vitest'

const methods = ['get', 'set', 'has', 'forEach', 'entries', 'keys', 'values', Symbol.iterator]
function fakeStorage() {
  const data: Record<string, string> = {}
  const s: any = {
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => { data[k] = String(v) },
    removeItem: (k: string) => { delete data[k] },
    clear: () => { for (const k of Object.keys(data)) delete data[k] },
    key: (i: number) => Object.keys(data)[i] ?? null,
  }
  Object.defineProperty(s, 'length', { get: () => Object.keys(data).length })
  for (const m of methods) if (!s[m]) s[m] = () => undefined
  return s
}

const trap = (name: string) =>
  new Proxy({}, {
    get: (_t, prop) => { throw new Error(`dom access at import: ${name}.${String(prop)}`) },
  })

;(globalThis as any).localStorage = (globalThis as any).sessionStorage = undefined;
;(globalThis as any).location = { href: "http://localhost/", origin: "http://localhost", pathname: "/", search: "", hash: "" };
;(globalThis as any).history = { state: null, length: 1, pushState() {}, replaceState() {}, back() {}, forward() {}, go() {} };
;(globalThis as any).document = undefined;
;(globalThis as any).window = new Proxy({
  localStorage: fakeStorage(),
  sessionStorage: fakeStorage(),
  location: { href: 'http://localhost/', origin: 'http://localhost', pathname: '/', hash: '', search: '' },
  navigator: { userAgent: 'node', language: 'en-US', languages: ['en-US'] },
  matchMedia: (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }),
  addEventListener() {}, removeEventListener() {}, dispatchEvent() {},
  setTimeout, clearTimeout, setInterval, clearInterval,
  trustedTypes: undefined,
  get localStorage() { return (globalThis as any).localStorage },
  get sessionStorage() { return (globalThis as any).sessionStorage },
  get navigator() { return (globalThis as any).navigator },
  get location() { return (globalThis as any).location },
  get history() { return (globalThis as any).history },
  get matchMedia() { return (globalThis as any).MatchMediaImpl },
  get document() { return (globalThis as any).document },
  get globalThis() { return globalThis },
  innerWidth: 1280, innerHeight: 800, devicePixelRatio: 1,
}, {
  get(t, p) {
    if (p in t) return (t as any)[p]
    if (p === '$el' || p === 'chrome') return undefined
    // a real browser window is the global object: it exposes every global
    if (p in globalThis) return (globalThis as any)[p]
    // Vue marks any object it sees with __v_isRef / __v_raw while proxying.
    if (typeof p === 'string' && p.startsWith('__v_')) return undefined
    if (typeof p === 'symbol' || p === 'toJSON') return undefined
    // render()/reactive() may probe then/catch finally (Promise interop)
    if (['then', 'catch', 'finally', '$$typeof', 'toJSON'].includes(String(p))) return undefined
    return trap('window')[p as any]
  },
})
;(globalThis as any).MatchMediaImpl = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} });
;(globalThis as any).window.MatchMedia = (globalThis as any).MatchMediaImpl;
;(globalThis as any).crypto ??= {};
;(globalThis as any).self = (globalThis as any).window;
class FakeAudio extends EventTarget {
  src = ''; currentTime = 0; duration = 0; volume = 1; paused = true
  play() { this.paused = false; return Promise.resolve() }
  pause() { this.paused = true }
  load() {}
}
;(globalThis as any).Audio = class extends FakeAudio { style: any = {}; id = ''
  constructor(src?: string) { super(); if (src) this.src = src } };
;(globalThis as any).window.Audio = (globalThis as any).Audio;
;(globalThis as any).MediaMetadata = class { title = ''; artist = ''; album = ''; artwork: any[] = [] };
;(globalThis as any).navigator ??= {};
;(globalThis as any).MutationObserver = class { observe() {} disconnect() {} };
(globalThis as any).ResizeObserver = class { observe() {} disconnect() {} unobserve() {} };
(globalThis as any).IntersectionObserver = class { observe() {} disconnect() {} unobserve() {} };
const el = { id: 'app', style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, setAttribute() {}, getAttribute: () => null, appendChild() {}, addEventListener() {}, removeEventListener() {}, innerHTML: '', children: [] as any[], firstChild: null, removeChild() {}, querySelector: () => null, querySelectorAll: () => [] }
;(globalThis as any).localStorage = (globalThis as any).window.localStorage;
;(globalThis as any).sessionStorage = (globalThis as any).window.sessionStorage;
;(globalThis as any).navigator.mediaSession = { metadata: null, playbackState: 'none', setActionHandler() {}, setPositionState() {} };
;(globalThis as any).document = new Proxy({
  createElement: () => ({ style: {}, setAttribute() {}, appendChild() {}, getContext: () => null }),
  documentElement: { style: { setProperty() {} } },
  head: { appendChild() {} }, body: { appendChild() {} },
  querySelector: () => null, querySelectorAll: () => [],
  addEventListener() {}, removeEventListener() {},
  cookie: '',
  getElementById: (id: string) => (id === 'app' || id === 'root' ? el : null),
  body: { appendChild() {}, childNodes: [], style: {} },
  readyState: 'complete',
  createTextNode: (t: string) => ({ text: t }),
}, {
  get(t, p) {
    if (p in t) return (t as any)[p]
    // feature detection / libs that enumerate DOM globals
    if (['all', 'fonts', 'compatMode', 'designMode', 'hidden', 'visibilityState', 'fullscreenElement', 'currentScript', 'implementation', 'styleSheets', 'scripts', 'images', 'forms', 'links', 'activeElement', 'defaultView', 'baseURI', 'title', 'charset'].includes(String(p))) return undefined
    return trap('document')[p as any]
  },
})



it('bundle imports', async () => {
  await import('/ssr-check.dcdb82b8.js')
  expect(true).toBe(true)
})
