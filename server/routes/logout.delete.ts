import { createError, defineEventHandler, getHeader, type H3Event } from 'nitro/h3'
import { useRuntimeConfig } from 'nitro/runtime-config'
import { useStorage } from 'nitro/storage'
import { hashToken, verifyJWTToken } from '~/server/utils/helpers'
import { isClientError, readJSONBody } from '~/server/utils/request'

async function readRefreshToken(event: H3Event) {
  const header = getHeader(event, 'x-refresh-token')
  if (header) return header

  const hasBody = Boolean(await event.req.clone().text())
  if (!hasBody) return undefined

  const { refreshToken } = await readJSONBody<{ refreshToken: string }>(event)
  if (refreshToken !== undefined && typeof refreshToken !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'Refresh Token must be a string' })
  }
  return refreshToken
}

export default defineEventHandler(async (event) => {
  try {
    const config = useRuntimeConfig()
    const storage = useStorage('db')
    const refreshToken = await readRefreshToken(event)
    const refresh = refreshToken ? verifyJWTToken(refreshToken, config.authRefreshSecret) : undefined

    if (refresh?.status === 'invalid') {
      throw createError({ statusCode: 401, statusMessage: 'Refresh Token is not valid' })
    }

    const bearer = getHeader(event, 'authorization')?.split(' ')[1]
    const auth = bearer ? verifyJWTToken(bearer, config.authSecret) : undefined

    if (refresh?.status !== 'valid') {
      if (!bearer) throw createError({ statusCode: 401, statusMessage: 'Token Not found' })

      if (auth?.status === 'valid') {
        if (!(await storage.getItem(`user:${auth.id}`))) {
          throw createError({ statusCode: 401, statusMessage: 'Session Not Found' })
        }
      } else {
        const access = verifyJWTToken(bearer, config.authAccessSecret)
        if (access.status === 'valid' && !refresh) {
          throw createError({ statusCode: 400, statusMessage: 'Refresh Token is required' })
        }
        if (access.status !== 'valid') {
          const isExpired = auth?.status === 'expired' || access.status === 'expired'
          throw createError({ statusCode: 401, statusMessage: isExpired ? 'Token Expired' : 'Invalid Token' })
        }
      }
    }

    if (refreshToken && refresh?.status === 'valid') {
      await storage.setItem(`revoked:${hashToken(refreshToken)}`, {
        revokedAt: new Date().toISOString(),
        userId: refresh.id,
      })
    }

    if (auth?.status === 'valid') await storage.removeItem(`user:${auth.id}`)

    event.res.status = 202
    return { statusCode: 202, statusMessage: 'Logout Successfully' }
  } catch (error: any) {
    if (isClientError(error)) throw error

    console.error('Auth logout DELETE', error)
    throw createError({
      statusCode: 500,
      statusMessage: 'Some Unknown Error Found',
    })
  }
})