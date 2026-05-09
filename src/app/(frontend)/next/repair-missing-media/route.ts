import configPromise from '@payload-config'
import { adminAuthenticatedAndNotContentManager } from '@/access/contentManagerRestrictions'
import { createLocalReq, getPayload } from 'payload'
import { promises as fs } from 'fs'
import { headers } from 'next/headers'
import path from 'path'

type MediaSizeName = 'thumbnail' | 'square' | 'small' | 'medium' | 'large' | 'xlarge' | 'og'

type MediaSizeRecord = {
  filename?: string | null
  url?: string | null
}

type RepairableMediaDoc = {
  id: string
  alt?: string | null
  filename?: string | null
  url?: string | null
  thumbnailURL?: string | null
  sizes?: Partial<Record<MediaSizeName, MediaSizeRecord | null>> | null
}

const MEDIA_DIR = path.resolve(process.cwd(), 'public/media')
const MEDIA_URL_PREFIX = '/media'
const MISSING_MEDIA_MARKER = 'Missing media references'
const SIZE_NAMES: MediaSizeName[] = ['thumbnail', 'square', 'small', 'medium', 'large', 'xlarge', 'og']

export const maxDuration = 60

const buildMediaURL = (filename: string): string => `${MEDIA_URL_PREFIX}/${filename}`

const isMissingReferenceValue = (value: string | null | undefined): boolean =>
  typeof value === 'string' && value.toLowerCase().includes(MISSING_MEDIA_MARKER.toLowerCase())

const fileExists = async (filename: string): Promise<boolean> => {
  try {
    await fs.access(path.join(MEDIA_DIR, filename))
    return true
  } catch {
    return false
  }
}

const getMediaUpdate = async (
  doc: RepairableMediaDoc,
): Promise<null | {
  thumbnailURL?: string
  url?: string
  sizes?: Partial<Record<MediaSizeName, MediaSizeRecord>>
}> => {
  const update: {
    thumbnailURL?: string
    url?: string
    sizes?: Partial<Record<MediaSizeName, MediaSizeRecord>>
  } = {}

  if (doc.filename) {
    const originalExists = await fileExists(doc.filename)

    if (
      originalExists &&
      (!doc.url || isMissingReferenceValue(doc.url) || isMissingReferenceValue(doc.alt))
    ) {
      update.url = buildMediaURL(doc.filename)
    }
  }

  const sizeUpdates: Partial<Record<MediaSizeName, MediaSizeRecord>> = {}

  for (const sizeName of SIZE_NAMES) {
    const size = doc.sizes?.[sizeName]
    const sizeFilename = size?.filename
    if (!sizeFilename) continue

    const exists = await fileExists(sizeFilename)
    if (!exists) continue

    if (!size?.url || isMissingReferenceValue(size.url)) {
      sizeUpdates[sizeName] = {
        ...(size ?? {}),
        url: buildMediaURL(sizeFilename),
      }
    }
  }

  if (Object.keys(sizeUpdates).length > 0) {
    const mergedSizes: Partial<Record<MediaSizeName, MediaSizeRecord>> = {}

    for (const sizeName of SIZE_NAMES) {
      const existingSize = doc.sizes?.[sizeName]
      if (existingSize) {
        mergedSizes[sizeName] = existingSize
      }
    }

    update.sizes = {
      ...mergedSizes,
      ...sizeUpdates,
    }
  }

  if (doc.sizes?.thumbnail?.filename) {
    const thumbExists = await fileExists(doc.sizes.thumbnail.filename)
    if (thumbExists && (!doc.thumbnailURL || isMissingReferenceValue(doc.thumbnailURL))) {
      update.thumbnailURL = buildMediaURL(doc.sizes.thumbnail.filename)
    }
  } else if (doc.filename) {
    const originalExists = await fileExists(doc.filename)
    if (originalExists && (!doc.thumbnailURL || isMissingReferenceValue(doc.thumbnailURL))) {
      update.thumbnailURL = buildMediaURL(doc.filename)
    }
  }

  return Object.keys(update).length > 0 ? update : null
}

export async function POST(): Promise<Response> {
  const payload = await getPayload({ config: configPromise })
  const requestHeaders = await headers()

  const { user } = await payload.auth({ headers: requestHeaders })

  if (!user) {
    return new Response('Action forbidden.', { status: 403 })
  }

  try {
    const payloadReq = await createLocalReq({ user }, payload)

    const canRepair = await adminAuthenticatedAndNotContentManager({ req: payloadReq })
    if (!canRepair) {
      return new Response('Action forbidden.', { status: 403 })
    }

    let page = 1
    let hasNextPage = true
    let repairedCount = 0
    let scannedCount = 0
    let skippedCount = 0

    while (hasNextPage) {
      const result = await payload.find({
        collection: 'media',
        depth: 0,
        limit: 100,
        overrideAccess: false,
        page,
        req: payloadReq,
        user,
      })

      for (const mediaDoc of result.docs as RepairableMediaDoc[]) {
        scannedCount += 1
        const update = await getMediaUpdate(mediaDoc)

        if (!update) {
          skippedCount += 1
          continue
        }

        await payload.update({
          collection: 'media',
          id: mediaDoc.id,
          data: update,
          depth: 0,
          overrideAccess: false,
          req: payloadReq,
          user,
        })

        repairedCount += 1
      }

      hasNextPage = result.hasNextPage
      page += 1
    }

    return Response.json({
      repairedCount,
      scannedCount,
      skippedCount,
      success: true,
    })
  } catch (e) {
    payload.logger.error({ err: e, message: 'Error repairing missing media references' })
    return new Response('Error repairing missing media references.', { status: 500 })
  }
}
