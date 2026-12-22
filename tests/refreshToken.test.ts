import { describe, expect, it } from 'bun:test'
import { randomBytes } from 'node:crypto'
import JWT from 'jsonwebtoken'
import { addTimeToNow, createJWTToken, hashToken, isEnabled, mapURL, safeCompare } from '../server/utils/helpers'
import { generateOTP } from '../server/utils/sms'

describe('auth helpers', () => {
  const secret = process.env.TEST_JWT_SECRET || randomBytes(32).toString('hex')
  const userId = '18031c43-d574-4f56-9c01-29e355e0154e'

  it('creates expiring auth, access, and refresh JWT tokens', () => {
    for (const type of ['auth', 'access', 'refresh'] as const) {
      const token = createJWTToken(type, userId, secret)
      const decoded = JWT.verify(token, secret) as { id: string; iat: number; exp: number }
      expect(decoded.id).toBe(userId)
      expect(typeof decoded.exp).toBe('number')
      expect(decoded.exp).toBeGreaterThan(decoded.iat)
    }
  })

  it('generates numeric OTPs with requested digit length', () => {
    const otp = generateOTP(6)
    expect(otp).toBeGreaterThanOrEqual(100_000)
    expect(otp).toBeLessThan(1_000_000)
  })

  it('compares strings safely and hashes tokens deterministically', () => {
    expect(safeCompare('123456', '123456')).toBe(true)
    expect(safeCompare('123456', '123457')).toBe(false)
    expect(safeCompare('12345', '123456')).toBe(false)
    expect(hashToken('sample-token')).toBe(hashToken('sample-token'))
    expect(hashToken('sample-token')).not.toBe(hashToken('other-token'))
  })

  it('parses boolean env values accurately', () => {
    expect(isEnabled(true)).toBe(true)
    expect(isEnabled('true')).toBe(true)
    expect(isEnabled(' TRUE ')).toBe(true)
    expect(isEnabled('false')).toBe(false)
    expect(isEnabled('')).toBe(false)
    expect(isEnabled(false)).toBe(false)
  })

  it('formats future ISO timestamps without milliseconds', () => {
    const ts = addTimeToNow({ minute: 5 })
    expect(ts).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)
    expect(new Date(ts).getTime()).toBeGreaterThan(Date.now())
  })

  it('supports string URLs in mapURL', () => {
    expect(mapURL('https://api.example.com', 'https://api.example.com', {})).toBe('https://api.example.com')
  })
})
