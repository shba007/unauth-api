import { randomInt } from 'node:crypto'
import { useRuntimeConfig } from 'nitro/runtime-config'
import { $fetch } from 'ofetch'

interface SMSResponse {
  return: boolean
  request_id: string
  message: string[]
}

export async function sendOTP(otp: number, phone: number | number[]) {
  const config = useRuntimeConfig()

  return await $fetch<SMSResponse>('https://www.fast2sms.com/dev/bulkV2', {
    method: 'GET',
    query: {
      authorization: config.smsSecret,
      variables_values: otp.toString(),
      route: 'otp',
      numbers: Array.isArray(phone) ? phone.join(',') : phone.toString(),
    },
  })
}

export function generateOTP(digits = 6) {
  const min = 10 ** (digits - 1)
  const max = 10 ** digits
  return randomInt(min, max)
}