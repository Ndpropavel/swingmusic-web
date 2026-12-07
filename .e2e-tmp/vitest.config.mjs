import path from 'path'
import { defineConfig } from 'vitest/config'
const dist = path.resolve(__dirname, '../dist')
export default defineConfig({
  root: '/opt/musicapp/webclient/.e2e-tmp',
  server: { fs: { strict: false, allow: ['/opt/musicapp', '/tmp'] } },
  resolve: { alias: [{ find: /^\/ssr-check\.(.+)\.js$/, replacement: path.join(dist, 'assets', 'index.$1.js') }] },
  esbuild: { charset: 'utf8' },
  test: { include: ['ssr.test.ts'], environment: 'node', testTimeout: 60000 },
})
