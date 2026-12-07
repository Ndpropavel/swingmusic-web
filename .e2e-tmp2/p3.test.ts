import { it, expect } from 'vitest'
it('imports an icon svg via the repo svg.d.ts', async () => {
  const m = await import('../../src/assets/icons/home.svg')
  expect(m).toBeTruthy()
})
