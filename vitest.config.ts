/* eslint-disable no-undef */

import path from 'path'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

const SVG_STUB = path.resolve(__dirname, 'src/test/svgStub.ts')

/**
 * In the app `import Icon from 'x.svg'` is a component (vite-svg-loader). In
 * tests every SVG import becomes a renderless stub, otherwise Vue warns
 * "Component <Anonymous> is missing template or render function".
 *
 * A plugin is used instead of `resolve.alias`: this Vite version treats a
 * RegExp alias as a *prefix* (replacing only the matched text and keeping the
 * rest of the specifier), which produces broken paths for `@/x.svg` imports.
 */
const svgStub = {
    name: 'svg-stub',
    enforce: 'pre' as const,
    // any import ending in `.svg`, including the `?component` variant
    resolveId(source: string) {
        return source.replace(/\?.*$/, '').endsWith('.svg') ? SVG_STUB : null
    },
}

export default defineConfig({
    plugins: [svgStub, vue()],
    resolve: {
        alias: [{ find: '@', replacement: path.resolve(__dirname, 'src') }],
    },
    test: {
        include: ['src/**/*.test.ts'],
        environment: 'node',
        setupFiles: ['src/test/setup.ts'],
    },
    // svg imports are turned into components by vite-svg-loader in the app;
    // component tests get a renderless stub instead (see src/test/svgStub.ts)
    server: { deps: { inline: [/PlayerBar\.vue/, /NowPlayingOverlay\.vue/, /QueueDrawer\.vue/, /Track(Row|Tile)\.vue/] } },
})
