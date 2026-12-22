import type { H3Event } from 'h3'
import JWT from 'jsonwebtoken'
import { UserInfo } from './models'

export interface JWTToken {
  id: string
  iat: number
  exp: number
}

export function defineProtectedEventHandler<T>(handler: (event: H3Event, user: UserInfo) => T | Promise<T>) {
  return defineEventHandler<T>(async (event) => {
    const config = useRuntimeConfig()
    const storage = useStorage()

    const authHeader = event.node.req.headers['authorization']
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
