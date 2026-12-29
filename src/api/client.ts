import createClient, { type Middleware } from 'openapi-fetch'
import type { components, paths } from './schema'
import { session } from '../auth/session'

export type Schemas = components['schemas']

/** A failed call, carrying the RFC 7807 problem slug (e.g. "reschedule-outside-week") when there is one. */
export class ApiError extends Error {
  readonly status: number
  readonly type: string | undefined
  /** The whole problem document, for extension members such as {@code candidates}. */
  readonly body: Record<string, unknown> | undefined

  constructor(status: number, type: string | undefined, message: string, body?: Record<string, unknown>) {
    super(message)
    this.status = status
    this.type = type
    this.body = body
  }
}

const PROBLEM_PREFIX = 'urn:climb-training:problem:'

const auth: Middleware = {
  async onRequest({ request }) {
    if (new URL(request.url).pathname.startsWith('/api/v1/auth/')) {
      return request
    }
    const token = await session.accessToken()
    if (token) {
      request.headers.set('Authorization', `Bearer ${token}`)
    }
    return request
  },
  onResponse({ request, response }) {
    if (response.status === 401 && !new URL(request.url).pathname.startsWith('/api/v1/auth/')) {
      session.expire()
    }
    return response
  },
}

export const api = createClient<paths>({
  baseUrl: import.meta.env.VITE_API_BASE_URL || window.location.origin,
})
api.use(auth)

type Result<T> = { data?: T; error?: unknown; response: Response }

/** Unwraps an openapi-fetch result, turning problem responses into {@link ApiError}. */
export async function call<T>(result: Promise<Result<T>>): Promise<T> {
  const { data, error, response } = await result
  if (error !== undefined || !response.ok) {
    throw toApiError(response, error)
  }
  return data as T
}

export function toApiError(response: Response, body: unknown): ApiError {
  const problem = (body ?? {}) as { type?: string; detail?: string; title?: string }
  const type = problem.type?.startsWith(PROBLEM_PREFIX) ? problem.type.slice(PROBLEM_PREFIX.length) : undefined
  return new ApiError(
    response.status,
    type,
    problem.detail ?? problem.title ?? `Request failed (${response.status})`,
    body as Record<string, unknown> | undefined,
  )
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong.'
}
