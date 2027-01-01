export const base = (import.meta.env.VITE_API_BASE_URL || window.location.origin).replace(/\/$/, '')
export const demoAllowed = import.meta.env.VITE_DEMO_MODE !== 'false'
export class ServiceError extends Error {
  constructor(public status: number) {
    super(
      status === 401
        ? 'Sign-in required. Check your email and password.'
        : status === 403
          ? 'Access denied.'
          : status === 409
            ? 'Record changed. Refresh and try again.'
            : status === 422
              ? 'Invalid fields. Check your input.'
              : status === 429
                ? 'Too many attempts. Please wait.'
                : 'Service unavailable. Check your connection and try again.',
    )
  }
}
export async function request<T>(
  path: string,
  method = 'GET',
  body?: unknown,
  blob = false,
  signal?: AbortSignal,
): Promise<T> {
  let r: Response
  try {
    r = await fetch(base + '/api/' + path, {
      credentials: 'include',
      cache: 'no-store',
      method,
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(12000)])
        : AbortSignal.timeout(12000),
      headers: { 'X-Matkavach': '1', ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ServiceError(0)
  }
  if (!r.ok) throw new ServiceError(r.status)
  if (r.status === 204) return undefined as T
  return (blob ? r.blob() : r.json()) as Promise<T>
}
