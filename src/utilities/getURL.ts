import canUseDOM from './canUseDOM'

/**
 * Read public URL env at runtime. Use bracket notation for `NEXT_PUBLIC_*` so Next.js
 * does not replace it with the build-time literal (Docker images are often built with
 * localhost while compose sets the real URL at container start).
 */
const envTrim = (key: 'SERVER_URL' | 'NEXT_PUBLIC_SERVER_URL' | 'VERCEL_PROJECT_PRODUCTION_URL') =>
  process.env[key]?.trim()

/** Prefer SERVER_URL at runtime (e.g. Docker). */
export const getServerSideURL = () => {
  const raw =
    envTrim('SERVER_URL') ||
    envTrim('NEXT_PUBLIC_SERVER_URL') ||
    (envTrim('VERCEL_PROJECT_PRODUCTION_URL')
      ? `https://${envTrim('VERCEL_PROJECT_PRODUCTION_URL')}`
      : 'http://localhost:3000')

  return raw.replace(/\/+$/, '') || 'http://localhost:3000'
}

export const getClientSideURL = () => {
  if (canUseDOM) {
    const protocol = window.location.protocol
    const domain = window.location.hostname
    const port = window.location.port

    return `${protocol}//${domain}${port ? `:${port}` : ''}`
  }

  if (envTrim('VERCEL_PROJECT_PRODUCTION_URL')) {
    return `https://${envTrim('VERCEL_PROJECT_PRODUCTION_URL')}`
  }

  return (envTrim('SERVER_URL') || envTrim('NEXT_PUBLIC_SERVER_URL') || '').replace(/\/+$/, '')
}
