import { describe, expect, it } from 'bun:test'
import JWT from 'jsonwebtoken'
import { H3Event, HTTPError } from 'nitro/h3'
import { createJWTToken, verifyJWTToken } from '../server/utils/helpers'
import { getUpstreamStatus, isClientError, readJSONBody } from '../server/utils/request'

const eventWith = (body?: string) => new H3Event(new Request('http://localhost/', { method: 'POST', body }))

describe('request helpers', () => {
  it('reads a JSON object body', async () => {
    expect(await readJSONBody<{ code: string }>(eventWith('{"code":"abc"}'))).toEqual({ code: 'abc' })
  })

  it('rejects empty, malformed, and non-object bodies with 400', async () => {
    const bodies = [undefined, '', '{bad', 'null', '[]', '"text"', '1']
    const errors = await Promise.all(bodies.map((body) => readJSONBody(eventWith(body)).catch((error) => error)))
    for (const error of errors) {
      expect(isClientError(error)).toBe(true)
      expect(error.status).toBe(400)
    }
  })

  it('separates client errors from upstream failures', () => {
    const upstream = Object.assign(new Error('upstream'), { statusCode: 400, response: { status: 400 } })
    expect(isClientError(upstream)).toBe(false)
    expect(getUpstreamStatus(upstream)).toBe(400)
    expect(getUpstreamStatus(new HTTPError({ status: 404 }))).toBeUndefined()
  })

  it('classifies valid, expired, and invalid tokens', () => {
    expect(verifyJWTToken(createJWTToken('refresh', 'user-1', 'a'), 'a')).toEqual({ status: 'valid', id: 'user-1' })
    expect(verifyJWTToken(JWT.sign({ id: 'user-1', exp: 1 }, 'a'), 'a')).toEqual({ status: 'expired' })
    expect(verifyJWTToken(createJWTToken('refresh', 'user-1', 'a'), 'b')).toEqual({ status: 'invalid' })
    expect(verifyJWTToken('bad', 'a')).toEqual({ status: 'invalid' })
  })
})