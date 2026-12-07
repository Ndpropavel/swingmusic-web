import path from 'path'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
const root = path.resolve(__dirname, '../')
const SVG_STUB = path.join(root, 'src/test/svgStub.ts')
const svgStub = { name: 'svg-stub', enforce: 'pre', resolveId(source) { return source.replace(/\?.*$/, '').endsWith('.svg') ? SVG_STUB : null } }
export default defineConfig({
  root: '/opt/musicapp/webclient/.e2e-tmp2',
  plugins: [svgStub, vue()],
  define: { 'import.meta.env.DEV': false, 'import.meta.env.BASE_URL': './' },
  resolve: { alias: [{ find: '@', replacement: path.join(root, 'src') }] },
  test: { include: ['shell.test.ts'], environment: 'node', setupFiles: [path.join(root, 'src/test/setup.ts')], testTimeout: 60000 },
})
