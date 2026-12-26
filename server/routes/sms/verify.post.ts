import { createError, readBody } from 'nitro/h3'
import { useRuntimeConfig } from 'nitro/runtime-config'
import { useStorage } from 'nitro/storage'
import { $fetch } from 'ofetch'
import { createJWTToken, createSignature, mapURL, safeCompare } from '~/server/utils/helpers'
import type { AuthResponse, PhoneStatus } from '~/server/utils/models'
import { defineProtectedEventHandler } from '~/server/utils/wrapper'

const MAX_OTP_ATTEMPTS = 5

export default defineProtectedEventHandler<AuthResponse>(async (event, user) => {
  const config = useRuntimeConfig()
  const storage = useStorage()
  if (!(user && user.phone)) {
    throw createError({ statusCode: 400, statusMessage: 'Send OTP First' })
  }

  const { otp } = await readBody<{ otp?: number | string }>(event)
  if (otp === undefined || otp === null) {
    throw createError({ statusCode: 400, statusMessage: 'OTP is required' })
  }

  const phoneStatus = (await storage.getItem(`phone:${user.phone}`)) as PhoneStatus | null
  if (!phoneStatus || !phoneStatus.otpTimeout) {
    throw createError({ statusCode: 400, statusMessage: 'Send OTP First' })
  }

  try {
    const attempts = phoneStatus.attempts ?? 0
    if (attempts >= MAX_OTP_ATTEMPTS) {
      throw createError({
        statusCode: 429,
        statusMessage: 'Too many failed OTP attempts',
      })
    }

    if (new Date(phoneStatus.otpTimeout).getTime() < Date.now()) {
      throw createError({ statusCode: 400, statusMessage: 'OTP expired' })
    }

    if (!safeCompare(String(phoneStatus.otp), String(otp))) {
      phoneStatus.attempts = attempts + 1
      await storage.setItem(`phone:${user.phone}`, phoneStatus)
      throw createError({
        statusCode: 401,
        statusMessage: "OTP don't match",
      })
    }

    const payload = { phone: user.phone }
    const response = await $fetch<{ id: string }>('/user/webhook', {
      baseURL: mapURL(config.apiUrl, config.apiUrl, event),
      method: 'GET',
      headers: {
        Signature: `${createSignature(payload, config.authWebhook)}`,
      },
      query: payload,
    })

    user.id = response.id

    // Invalidate OTP and reset counters
    phoneStatus.otp = 0
    phoneStatus.otpTimeout = ''
    phoneStatus.attempts = 0
    phoneStatus.retryCount = 0
    phoneStatus.verified = true
    await storage.setItem(`phone:${user.phone}`, phoneStatus)

    const accessToken = createJWTToken('access', user.id, config.authAccessSecret)
    const refreshToken = createJWTToken('refresh', user.id, config.authRefreshSecret)

    return {
      isRegistered: true,
      token: { access: accessToken, refresh: refreshToken },
      user: { phone: user.phone },
    }
  } catch (error: any) {
    console.error('Auth sms/verify POST', error)

    if (error.statusCode === 400 || error.statusCode === 401 || error.statusCode === 429) {
      throw error
    }
    if (error.statusCode === 404 || error?.response?.status === 404) {
      phoneStatus.otp = 0
      phoneStatus.otpTimeout = ''
      phoneStatus.attempts = 0
      phoneStatus.retryCount = 0
      phoneStatus.verified = true
      await storage.setItem(`phone:${user.phone}`, phoneStatus)

      const authToken = createJWTToken('auth', user.id, config.authSecret)
      return {
        isRegistered: false,
        token: { auth: authToken },
        user: { phone: user.phone },
      }
    }

    throw createError({
      statusCode: 500,
      statusMessage: 'Some Unknown Error Found',
    })
  }
})