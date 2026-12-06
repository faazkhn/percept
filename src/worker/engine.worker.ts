import { expose } from 'comlink'
import { ENGINE_VERSION } from '@/engine'

const api = {
  ping: () => `pong ${ENGINE_VERSION}`,
}

export type EngineApi = typeof api
expose(api)
