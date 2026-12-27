import { createError, defineEventHandler } from 'nitro/h3'
import { useRuntimeConfig } from 'nitro/runtime-config'
import { useStorage } from 'nitro/storage'
import JWT from 'jsonwebtoken'
import { createJWTToken, hashToken } from '~/server/utils/helpers'
import { isClientError, readJSONBody } from '~/server/utils/request'
import type { JWTToken } from '~/server/utils/wrapper'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig()
  const storage = useStorage('db')

  try {
    const { refreshToken } = await readJSONBody<{ refreshToken: string }>(event)
    if (!refreshToken || typeof refreshToken !== 'string') {
      throw createError({
        statusCode: 401,
        statusMessage: 'Refresh Token not found',
      })
    }

    const isRevoked = await storage.getItem(`revoked:${hashToken(refreshToken)}`)
    if (isRevoked) {
      throw createError({
        statusCode: 401,
        statusMessage: 'Refresh Token has been revoked',
      })
    }

    const { id } = JWT.verify(refreshToken, config.authRefreshSecret) as JWTToken
    const accessToken = createJWTToken('access', id, config.authAccessSecret)

    return { accessToken }
  } catch (error: any) {
    if (isClientError(error)) throw error
    if (error instanceof JWT.TokenExpiredError) {
      throw createError({
        statusCode: 401,
        statusMessage: 'Refresh Token Expired',
      })
    }
    if (error instanceof JWT.JsonWebTokenError) {
      throw createError({
        statusCode: 401,
        statusMessage: 'Refresh Token is not valid',
      })
    }

    console.error('Auth token PUT', error)
    throw createError({
      statusCode: 500,
      statusMessage: 'Some Unknown Error Found',
    })
  }
})