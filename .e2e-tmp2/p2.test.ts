import { it, expect } from 'vitest'
it('imports icon svg', async () => {
  const m = await import('@/assets/icons/home.svg')
  expect(m).toBeTruthy()
})
