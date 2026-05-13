import type { Endpoint } from 'payload'
import { APIError } from 'payload'

import { syncBusinessProfiles } from '@/jobs/syncBusinessProfiles'

export const syncBusinessProfilesEndpoint: Endpoint = {
  path: '/business-profiles/sync-all',
  method: 'post',
  handler: async (req) => {
    if (!req.user) {
      throw new APIError('Unauthorized', 401)
    }

    const result = await syncBusinessProfiles({ req })

    return Response.json({
      ok: true,
      ...result,
    })
  },
}

export const businessProfileEndpoints: Endpoint[] = [syncBusinessProfilesEndpoint]
