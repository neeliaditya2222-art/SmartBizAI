import { env } from '../config/env.js'
import { businessDataRepository } from './businessDataRepository.js'
import { mongoBusinessRepository } from './mongoBusinessRepository.js'

export function getActiveRepository(mode = env.DATA_SOURCE_MODE) {
  if (mode === 'mongodb') {
    return mongoBusinessRepository
  }
  return businessDataRepository
}
