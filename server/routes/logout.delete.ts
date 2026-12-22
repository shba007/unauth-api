export default defineProtectedEventHandler<{
  statusCode: number
  statusMessage: string
}>(async (event, user) => {
  try {
    const storage = useStorage()
    const body = await readBody<{ refreshToken?: string }>(event).catch(() => ({}))
    const refreshToken = body?.refreshToken ?? event.node.req.headers['x-refresh-token']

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
