import { randomUUID } from 'node:crypto'
import { createError } from 'nitro/h3'
import { useRuntimeConfig } from 'nitro/runtime-config'
import { useStorage } from 'nitro/storage'
import { $fetch } from 'ofetch'
import { createJWTToken, createSignature, mapURL } from '~/server/utils/helpers'
import type { AuthResponse, PhoneStatus } from '~/server/utils/models'
import { getUpstreamStatus, isClientError, readJSONBody } from '~/server/utils/request'
import { defineProtectedEventHandler } from '~/server/utils/wrapper'

export default defineProtectedEventHandler<Omit<AuthResponse, 'user'>>(async (event, user) => {
  const config = useRuntimeConfig()
  const storage = useStorage('db')

  try {
    const phoneStatus = (await storage.getItem(`phone:${user.phone}`)) as PhoneStatus | null

    if (!(user && phoneStatus && phoneStatus.verified)) {
      throw createError({
        statusCode: 400,
        statusMessage: 'OAuth or SMS Login first',
      })
    }

    const body = await readJSONBody<{
      name: string | null
      image: string | null
      email: string | null
      dob: string
      gender: string
    }>(event)
    if (typeof body.dob !== 'string' || Number.isNaN(Date.parse(body.dob)) || typeof body.gender !== 'string' || !body.gender) {
      throw createError({ statusCode: 400, statusMessage: 'Valid dob and gender fields are required' })
    }
    const payload = {
      id: randomUUID(),
      name: user.name ?? body.name,
      image: user.image ?? body.image,
      email: user.email ?? body.email,
      phone: user.phone,
      dob: body.dob,
      gender: body.gender,
    }
    console.info('Auth register POST: creating user')

    const response = await $fetch<{ id: string }>('/user/webhook', {
      baseURL: mapURL(config.apiUrl, config.apiUrl, event),
      method: 'POST',
      headers: {
        Signature: `${createSignature(payload, config.authWebhook)}`,
      },
      body: payload,
    })

    // Reset retryCount and clear verified state to prevent replay
    phoneStatus.retryCount = 0
    phoneStatus.verified = false
    await storage.setItem(`phone:${user.phone}`, phoneStatus)

    const accessToken = createJWTToken('access', response.id, config.authAccessSecret)
    const refreshToken = createJWTToken('refresh', response.id, config.authRefreshSecret)

    return {
      isRegistered: true,
      token: { access: accessToken, refresh: refreshToken },
    }
  } catch (error: any) {
    if (isClientError(error)) throw error

    const upstreamStatus = getUpstreamStatus(error)
    if (upstreamStatus === 400 || upstreamStatus === 422) {
      throw createError({ statusCode: 400, statusMessage: 'Invalid registration details' })
    }
    if (upstreamStatus === 409) {
      throw createError({
        statusCode: 409,
        statusMessage: 'Phone or Email already exists',
      })
    }

    console.error('Auth register POST', error)
    throw createError({
      statusCode: 500,
      statusMessage: 'Some Unknown Error Found',
    })
  }
})