import { expect, test } from 'vitest'
import { ENGINE_VERSION } from '@/engine'

test('engine module loads', () => {
  expect(ENGINE_VERSION).toMatch(/\d+\.\d+\.\d+/)
})
