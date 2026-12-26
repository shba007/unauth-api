import { defineEventHandler } from 'nitro/h3'
import { getHealthStatus } from '~/server/utils/health'

export default defineEventHandler(() => {
  return getHealthStatus()
})