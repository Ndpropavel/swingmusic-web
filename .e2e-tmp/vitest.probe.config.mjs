import path from 'path'
import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
const root = path.resolve(__dirname, '..')
import fs from 'node:fs'
const logPlugin = { name: 'log', transform(code, id) { if (id.includes('/src/')) fs.appendFileSync('/tmp/mt/transform.log', id + '\n') } }
const SVG_STUB = path.join(root, 'src/test/svgStub.ts')
const layoutNoop = () => ({ name: 'layout-noop', enforce: 'pre', transform(code, id) { if (id.endsWith('.json') || id.endsWith('.d.ts')) return null; return null },
  load(id) { if (id.includes('/src/') && !id.includes('node_modules')) fs.appendFileSync('/tmp/mt/load.log', id + '\n') } })
const svgStub = { name: 'svg-stub', enforce: 'pre', resolveId(source) { return source.replace(/\?.*$/, '').endsWith('.svg') ? SVG_STUB : null } }
export default defineConfig({
  root: '/opt/musicapp/webclient/.e2e-tmp',
  plugins: [layoutNoop(), svgStub, vue(), logPlugin],
  define: { 'import.meta.env.DEV': false, 'import.meta.env.BASE_URL': './' },
  resolve: { alias: [{ find: '@', replacement: path.join(root, 'src') }] },
  esbuild: { loader: { '.ts': 'ts' } },
  optimizeDeps: { exclude: [] },
  test: { include: ['probe.test.ts'], environment: 'node', setupFiles: [path.join(root, 'src/test/setup.ts')], testTimeout: 60000 },
})
