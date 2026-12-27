import { createError, defineEventHandler, getHeader, type H3Event } from 'nitro/h3'
import { useRuntimeConfig } from 'nitro/runtime-config'
import { useStorage } from 'nitro/storage'
import JWT from 'jsonwebtoken'
import type { UserInfo } from './models'

export interface JWTToken {
  id: string
  iat: number
  exp: number
}

export function defineProtectedEventHandler<T>(handler: (event: H3Event, user: UserInfo) => T | Promise<T>) {
  return defineEventHandler<T>(async (event) => {
    const config = useRuntimeConfig()
    const storage = useStorage('db')

    const authHeader = getHeader(event, 'authorization')
    const token = authHeader && authHeader.split(' ')[1]

    if (!token) {
      throw createError({
        statusCode: 401,
        statusMessage: 'Token Not found',
      })
    }

    let userId: string
    try {
      const payload = JWT.verify(token, config.authSecret) as JWTToken
      userId = payload.id
    } catch (error) {
      throw error instanceof JWT.TokenExpiredError
        ? createError({
            statusCode: 401,
            statusMessage: 'Token Expired',
          })
        : createError({
            statusCode: 401,
            statusMessage: 'Invalid Token',
          })
    }

    const user = (await storage.getItem(`user:${userId}`)) as UserInfo | null
    if (!user) {
      throw createError({
        statusCode: 401,
        statusMessage: 'Session Not Found',
      })
    }

    return handler(event, user)
  })
}