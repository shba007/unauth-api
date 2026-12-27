import crypto from 'node:crypto'
import { createError, defineEventHandler, getHeader } from 'nitro/h3'
import { useRuntimeConfig } from 'nitro/runtime-config'
import { useStorage } from 'nitro/storage'
import JWT from 'jsonwebtoken'
import { $fetch } from 'ofetch'
import { addTimeToNow, createJWTToken, createSignature, isEnabled, mapURL } from '~/server/utils/helpers'
import type { AuthResponse, PhoneStatus } from '~/server/utils/models'
import { getUpstreamStatus, isClientError, readJSONBody } from '~/server/utils/request'
import { generateOTP, sendOTP } from '~/server/utils/sms'

const PHONE_REGEX = /^\+?\d{7,15}$/

export default defineEventHandler<Omit<AuthResponse, 'user'>>(async (event) => {
  const config = useRuntimeConfig()
  const storage = useStorage('db')
  const { action, phone } = await readJSONBody<{
    action: 'login' | 'register'
    phone: string
  }>(event)

  if (!action || !phone || typeof phone !== 'string' || (action !== 'login' && action !== 'register')) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Valid action (login|register) and phone fields are required',
    })
  }

  const normalizedPhone = phone.trim()
  if (!PHONE_REGEX.test(normalizedPhone)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid phone number format',
    })
  }

  let phoneStatus = (await storage.getItem(`phone:${normalizedPhone}`)) as PhoneStatus | null
  if (phoneStatus && new Date(phoneStatus.retryTimeout).getTime() > Date.now()) {
    throw createError({ statusCode: 429, statusMessage: 'Retry not expired' })
  }

  try {
    const authHeader = getHeader(event, 'authorization')
    const token = authHeader && authHeader.split(' ')[1]
    let user: { id: string; phone: string }

    if (token) {
      const payload = JWT.verify(token, config.authSecret) as { id: string }
      const existingUser = (await storage.getItem(`user:${payload.id}`)) as {
        id: string
        phone: string
      } | null
      if (!existingUser) {
        throw createError({ statusCode: 401, statusMessage: 'Session Not Found' })
      }
      user = existingUser
      user.phone = normalizedPhone
    } else {
      user = {
        id: crypto.randomUUID(),
        phone: normalizedPhone,
      }
    }

    await storage.setItem(`user:${user.id}`, user)

    let isUserFound = true
    if (action === 'register') {
      try {
        const payload = { phone: normalizedPhone }
        await $fetch('/user/webhook', {
          baseURL: mapURL(config.apiUrl, config.apiUrl, event),
          method: 'GET',
          headers: {
            Signature: `${createSignature(payload, config.authWebhook)}`,
          },
          query: payload,
        })

        isUserFound = true
      } catch (error: any) {
        if (getUpstreamStatus(error) === 404) {
          isUserFound = false
        } else {
          throw error
        }
      }
    }

    if (action === 'register' && isUserFound) {
      const authToken = createJWTToken('auth', user.id, config.authSecret)
      return { isRegistered: true, token: { auth: authToken } }
    }

    let otp: number
    if (config.testPhone && normalizedPhone === config.testPhone) {
      otp = Number.parseInt(config.testOTP, 10)
    } else {
      otp = generateOTP()
      if (isEnabled(config.smsSend)) {
        const numericPhone = normalizedPhone.replace(/^\+/, '')
        await sendOTP(otp, Number(numericPhone))
      }
    }

    const retryCount = phoneStatus == null ? 0 : ++phoneStatus.retryCount
    phoneStatus = {
      otp,
      otpTimeout: addTimeToNow({ minute: 5 }),
      retryCount,
      retryTimeout: addTimeToNow(retryCount >= 3 ? { hour: 3 } : { second: 30 }),
      verified: false,
      attempts: 0,
    }

    await storage.setItem(`phone:${user.phone}`, phoneStatus)

    const authToken = createJWTToken('auth', user.id, config.authSecret)

    return {
      isRegistered: false,
      timeoutAt: phoneStatus.otpTimeout,
      retryTimeoutAt: phoneStatus.retryTimeout,
      token: { auth: authToken },
    }
  } catch (error: any) {
    if (isClientError(error)) throw error
    if (error instanceof JWT.TokenExpiredError) {
      throw createError({ statusCode: 401, statusMessage: 'Token Expired' })
    }
    if (error instanceof JWT.JsonWebTokenError) {
      throw createError({ statusCode: 401, statusMessage: 'Invalid Token' })
    }

    console.error('Auth sms/otp POST', error)
    throw createError({
      statusCode: 500,
      statusMessage: 'Some Unknown Error Found',
    })
  }
})