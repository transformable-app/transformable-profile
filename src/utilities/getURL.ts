import canUseDOM from './canUseDOM'

/**
 * Read env without static `process.env.NEXT_PUBLIC_*` access so Next.js does not
 * replace values with build-time literals (Docker build often uses localhost).
 */
function pickEnv(name: string): string | undefined {
  if (typeof process === 'undefined') return undefined
  const value = Reflect.get(process.env, name)
  return typeof value === 'string' ? value.trim() : undefined
}

/**
 * Public site URL from runtime environment only (no request headers).
 * Prefer `SERVER_URL`, then `NEXT_PUBLIC_SERVER_URL`, then Vercel, then localhost.
 */
export function getRuntimePublicSiteURL(): string {
  const server = pickEnv('SERVER_URL')
  const nextPublic = pickEnv('NEXT_PUBLIC_SERVER_URL')
  const vercel = pickEnv('VERCEL_PROJECT_PRODUCTION_URL')
  const raw =
    server ||
    nextPublic ||
    (vercel ? `https://${vercel}` : '') ||
    'http://localhost:3000'

  return raw.replace(/\/+$/, '') || 'http://localhost:3000'
}

/** Same as {@link getRuntimePublicSiteURL} — kept for existing imports. */
export const getServerSideURL = () => getRuntimePublicSiteURL()

export const getClientSideURL = () => {
  if (canUseDOM) {
    const protocol = window.location.protocol
    const domain = window.location.hostname
    const port = window.location.port

    return `${protocol}//${domain}${port ? `:${port}` : ''}`
  }

  const vercel = pickEnv('VERCEL_PROJECT_PRODUCTION_URL')
  if (vercel) {
    return `https://${vercel}`
  }

  return (pickEnv('SERVER_URL') || pickEnv('NEXT_PUBLIC_SERVER_URL') || '').replace(/\/+$/, '')
}
