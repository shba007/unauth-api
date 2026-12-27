import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { createError } from 'nitro/h3'
import { $fetch } from 'ofetch'
import JWT from 'jsonwebtoken'

interface GoogleTokensResult {
  id_token: string
  access_token: string
  refresh_token: string
  expires_in: number
  scope: string
}

interface GoogleUserResult {
  id: string
  email: string
  verified_email: boolean
  name: string
  given_name: string
  family_name: string
  picture: string
  locale: string
}

export function createSignature(payload: unknown, secret: string) {
  return createHmac('sha256', secret).update(JSON.stringify(payload)).digest('hex')
}

export function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export function safeCompare(a: string, b: string) {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  if (bufA.length !== bufB.length) return false
  return timingSafeEqual(bufA, bufB)
}

export function isEnabled(value: unknown): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') return value.trim().toLowerCase() === 'true'
  return false
}

export function getGoogleOAuthURL(clientId: string, redirectUrl: string) {
  const rootUrl = 'https://accounts.google.com/o/oauth2/v2/auth'

  const options = {
    client_id: clientId,
    redirect_uri: redirectUrl,
    access_type: 'offline',
    response_type: 'code',
    prompt: 'consent',
    scope: ['https://www.googleapis.com/auth/userinfo.profile', 'https://www.googleapis.com/auth/userinfo.email'].join(' '),
  }

  const qs = new URLSearchParams(options)

  return `${rootUrl}?${qs.toString()}`
}

export async function getGoogleUser({ code, client_id, client_secret, redirect_uri }: { code: string; client_id: string; client_secret: string; redirect_uri: string }) {
  const values = {
    code,
    client_id,
    client_secret,
    redirect_uri,
    grant_type: 'authorization_code',
  }

  const qs = new URLSearchParams(values)

  const { access_token } = await $fetch<GoogleTokensResult>('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: qs.toString(),
  })

  return await $fetch<GoogleUserResult>('https://www.googleapis.com/oauth2/v2/userinfo?alt=json', {
    method: 'GET',
    headers: { Authorization: `Bearer ${access_token}` },
  })
}

export function addTimeToNow({ days = 0, hour = 0, minute = 0, second = 0 }: { days?: number; hour?: number; minute?: number; second?: number }): string {
  const millisecond = (((days * 24 + hour) * 60 + minute) * 60 + second) * 1000

  return new Date(Date.now() + millisecond).toISOString().slice(0, -5) + 'Z'
}

enum TokenType {
  auth = '30m',
  refresh = '30d',
  access = '3m',
}

export function createJWTToken(type: 'auth' | 'refresh' | 'access', id: string, secret: string) {
  const expiresIn = TokenType[type]
  return JWT.sign({ id }, secret, { expiresIn })
}

export function verifyJWTToken(token: string, secret: string): { status: 'valid'; id: string } | { status: 'expired' | 'invalid' } {
  try {
    const { id } = JWT.verify(token, secret) as { id: string }
    return { status: 'valid', id }
  } catch (error) {
    if (error instanceof JWT.TokenExpiredError) return { status: 'expired' }
    if (error instanceof JWT.JsonWebTokenError) return { status: 'invalid' }
    throw error
  }
}

export function mapURL(dict: string | Record<string, string>, urlMap: string | Record<string, string>, event: any): string {
  if (typeof dict === 'string') {
    return dict
  }

  if (typeof urlMap !== 'object' || urlMap === null) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Invalid URL mapping configuration',
    })
  }

  const origin = event?.req?.headers?.get?.('origin') ?? event?.node?.req?.headers?.origin
  const normalizedOrigin = typeof origin === 'string' && origin.length > 0 ? origin : 'http://localhost:4000'
  const allowedEntries = Object.entries(urlMap)
  const matched = allowedEntries.find(([, value]) => value === `${normalizedOrigin}/api`)

  if (!matched) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Origin not allowed',
    })
  }

  const resolved = dict[matched[0]]
  if (!resolved) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Missing mapped URL for origin',
    })
  }

  return resolved
}