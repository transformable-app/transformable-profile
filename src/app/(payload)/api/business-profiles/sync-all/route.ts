import configPromise from '@payload-config'
import { createLocalReq, getPayload } from 'payload'
import { revalidatePath, revalidateTag } from 'next/cache'
import { headers } from 'next/headers'

import { syncBusinessProfiles } from '@/jobs/syncBusinessProfiles'

export async function POST(): Promise<Response> {
  const payload = await getPayload({ config: configPromise })
  const requestHeaders = await headers()
  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user) {
    return Response.json({ message: 'Unauthorized' }, { status: 401 })
  }

  const req = await createLocalReq({ user }, payload)
  const result = await syncBusinessProfiles({ req })

  if ('succeeded' in result && typeof result.succeeded === 'number' && result.succeeded > 0) {
    revalidatePath('/posts')
    revalidateTag('posts-sitemap', 'max')
  }

  return Response.json({
    ok: true,
    ...result,
  })
}
