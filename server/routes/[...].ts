import { createError, defineEventHandler } from 'nitro/h3'

export default defineEventHandler(() => {
  throw createError({
    statusCode: 404,
    statusMessage: 'Not Found',
  })
})