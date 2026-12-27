import { createError, type H3Event, HTTPError, readBody } from 'nitro/h3'

export async function readJSONBody<T extends object>(event: H3Event): Promise<Partial<T>> {
  let body: unknown
  try {
    body = await readBody(event)
  } catch (error) {
    if (HTTPError.isError(error) && error.status < 500) throw error
    throw createError({ statusCode: 400, statusMessage: 'Invalid request body' })
  }

  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw createError({ statusCode: 400, statusMessage: 'A JSON object body is required' })
  }

  return body as Partial<T>
}

export function isClientError(error: unknown): error is HTTPError {
  return HTTPError.isError(error) && error.status < 500
}

export function getUpstreamStatus(error: any): number | undefined {
  return HTTPError.isError(error) ? undefined : (error?.response?.status ?? error?.statusCode)
}