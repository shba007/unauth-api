import { createError, defineEventHandler } from 'nitro/h3'
import { useRuntimeConfig } from 'nitro/runtime-config'
import { useStorage } from 'nitro/storage'
import { $fetch } from 'ofetch'
import { createJWTToken, createSignature, getGoogleUser, mapURL } from '~/server/utils/helpers'
import type { AuthResponse } from '~/server/utils/models'
import { getUpstreamStatus, isClientError, readJSONBody } from '~/server/utils/request'

export default defineEventHandler<AuthResponse>(async (event) => {
  const config = useRuntimeConfig()
  const storage = useStorage('db')

  try {
    const { code } = await readJSONBody<{ code: string }>(event)
    if (typeof code !== 'string' || !code) {
      throw createError({ statusCode: 400, statusMessage: 'Google authorization code is required' })
    }
    const OAuthUser = await getGoogleUser({
      code,
      client_id: config.oauthGoogleId,
      client_secret: config.oauthGoogleSecret,
      redirect_uri: mapURL(config.oauthGoogleRedirect, config.apiUrl, event),
    }).catch((error: any) => {
      if (error?.data?.error === 'invalid_grant') {
        throw createError({ statusCode: 400, statusMessage: 'Google authorization code is invalid or expired' })
      }
      throw error
    })

    try {
      const payload = { email: OAuthUser.email }
      const user = await $fetch<{ id: string; name: string; email: string }>('/user/webhook', {
        baseURL: mapURL(config.apiUrl, config.apiUrl, event),
        method: 'GET',
        headers: {
          Signature: `${createSignature(payload, config.authWebhook)}`,
        },
        query: payload,
      })

      const accessToken = createJWTToken('access', user.id, config.authAccessSecret)
      const refreshToken = createJWTToken('refresh', user.id, config.authRefreshSecret)

      return {
        isRegistered: true,
        token: { access: accessToken, refresh: refreshToken },
        user,
      }
    } catch (error: any) {
      if (getUpstreamStatus(error) === 404) {
        const user = {
          id: OAuthUser.id,
          name: OAuthUser.name,
          image: OAuthUser.picture,
          email: OAuthUser.email,
        }

        await storage.setItem(`user:${user.id}`, user)
        const authToken = createJWTToken('auth', user.id, config.authSecret)

        return {
          isRegistered: false,
          token: { auth: authToken },
          user: {
            name: user.name,
            email: user.email,
          },
        }
      }
      throw error
    }
  } catch (error: any) {
    if (isClientError(error)) throw error

    console.error('Auth oauth/google POST', error)

    throw createError({
      statusCode: 500,
      statusMessage: 'Some Unknown Error Found',
    })
  }
})