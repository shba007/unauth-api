import { randomUUID } from 'node:crypto'
import { createError, defineEventHandler } from 'nitro/h3'
import { useRuntimeConfig } from 'nitro/runtime-config'
import { $fetch } from 'ofetch'
import { createJWTToken, createSignature, mapURL } from '~/server/utils/helpers'
import type { AuthResponse } from '~/server/utils/models'

export default defineEventHandler<Promise<Omit<AuthResponse, 'user'>>>(async (event) => {
  try {
    const config = useRuntimeConfig()
    const uuid = randomUUID()

    const payload = {
      id: uuid,
      name: `anonymous-${uuid.slice(0, 6)}`,
      image: null,
      email: null,
      phone: null,
      dob: null,
      gender: null,
    }

    const response = await $fetch<{ id: string }>('/user/webhook', {
      baseURL: mapURL(config.apiUrl, config.apiUrl, event),
      method: 'POST',
      headers: { Signature: `${createSignature(payload, config.authWebhook)}` },
      body: payload,
    })

    const accessToken = createJWTToken('access', response.id, config.authAccessSecret)
    const refreshToken = createJWTToken('refresh', response.id, config.authRefreshSecret)

    return {
      isRegistered: false,
      token: { access: accessToken, refresh: refreshToken },
    }
  } catch (error: any) {
    console.error('Auth anonymous GET', error)

    throw createError({
      statusCode: 500,
      statusMessage: 'Some Unknown Error Found',
    })
  }
})