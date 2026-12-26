import { createError, getHeader, readBody } from 'nitro/h3'
import { useStorage } from 'nitro/storage'
import { hashToken } from '~/server/utils/helpers'
import { defineProtectedEventHandler } from '~/server/utils/wrapper'

export default defineProtectedEventHandler<{
  statusCode: number
  statusMessage: string
}>(async (event, user) => {
  try {
    const storage = useStorage()
    const body = await readBody<{ refreshToken?: string }>(event).catch(() => ({}))
    const refreshToken = body?.refreshToken ?? getHeader(event, 'x-refresh-token')

    if (typeof refreshToken === 'string' && refreshToken.length > 0) {
      await storage.setItem(`revoked:${hashToken(refreshToken)}`, {
        revokedAt: new Date().toISOString(),
        userId: user.id,
      })
    }

    await storage.removeItem(`user:${user.id}`)

    return { statusCode: 202, statusMessage: 'Logout Successfully' }
  } catch (error: any) {
    console.error('Auth logout DELETE', error)

    throw createError({
      statusCode: 500,
      statusMessage: 'Some Unknown Error Found',
    })
  }
})