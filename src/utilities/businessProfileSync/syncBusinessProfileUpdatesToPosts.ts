import type { PayloadRequest } from 'payload'
import { createHash } from 'node:crypto'

import { lexicalParagraph } from '@/utilities/lexicalParagraph'

import type { BusinessProfileSyncData, BusinessProfileUpdate } from './types'

/** Same pattern as seed: avoids `revalidatePath` in post hooks (throws outside Next cache context). */
const programmaticPostContext = { disableRevalidate: true } as const

const googlePostTypes = new Set(['event', 'offer', 'update'])

const normalizeGooglePostType = (
  value: BusinessProfileUpdate['type'],
): 'event' | 'offer' | 'update' =>
  value && googlePostTypes.has(value) ? value : 'update'

const fingerprintPayload = (profileId: string, update: BusinessProfileUpdate): string =>
  [
    profileId,
    update.id?.trim() ?? '',
    update.title?.trim() ?? '',
    update.text?.trim() ?? '',
    update.type ?? '',
    update.publishedAt?.trim() ?? '',
    update.updatedAt?.trim() ?? '',
    update.sourceUrl?.trim() ?? '',
    update.actionUrl?.trim() ?? '',
    update.imageUrl?.trim() ?? '',
  ].join('\u001f')

export const computeGoogleUpdateFingerprint = (
  profileId: string,
  update: BusinessProfileUpdate,
): string => createHash('sha256').update(fingerprintPayload(profileId, update)).digest('hex')

const parseOptionalIsoDate = (value: string | undefined): string | undefined => {
  if (!value?.trim()) return undefined
  const ms = Date.parse(value.trim())
  if (!Number.isFinite(ms)) return undefined
  return new Date(ms).toISOString()
}

const buildTitle = (update: BusinessProfileUpdate, profileName: string): string => {
  const t = update.title?.trim()
  if (t) return t
  const prefix = profileName.trim() || 'Business'
  return `${prefix} update`
}

const buildContentText = (update: BusinessProfileUpdate, title: string): string => {
  const parts: string[] = []
  const body = update.text?.trim()
  if (body) parts.push(body)
  const link = update.actionUrl?.trim() || update.sourceUrl?.trim()
  if (link) parts.push(link)
  const combined = parts.join('\n\n').trim()
  return combined || title
}

const ensureUniquePostSlug = async ({
  baseSlug,
  excludeId,
  req,
}: {
  baseSlug: string
  excludeId?: string
  req: PayloadRequest
}): Promise<string> => {
  let candidate = baseSlug
  let suffix = 2

  while (true) {
    const existing = await req.payload.find({
      collection: 'posts',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      req,
      where: {
        slug: { equals: candidate },
        ...(excludeId ? { id: { not_equals: excludeId } } : {}),
      },
    })

    if (existing.totalDocs === 0) return candidate

    candidate = `${baseSlug}-${suffix}`
    suffix += 1
  }
}

const findExistingSyncedPost = async ({
  fingerprint,
  googleUpdateId,
  profileId,
  req,
}: {
  fingerprint: string
  googleUpdateId: string | undefined
  profileId: string
  req: PayloadRequest
}) => {
  if (googleUpdateId) {
    const byId = await req.payload.find({
      collection: 'posts',
      depth: 0,
      limit: 1,
      overrideAccess: true,
      pagination: false,
      req,
      where: {
        and: [
          { businessProfile: { equals: profileId } },
          { googleUpdateId: { equals: googleUpdateId } },
          { source: { equals: 'business-profile' } },
        ],
      },
    })
    if (byId.docs[0]) return byId.docs[0]
  }

  const byFp = await req.payload.find({
    collection: 'posts',
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    req,
    where: {
      and: [
        { businessProfile: { equals: profileId } },
        { googleUpdateFingerprint: { equals: fingerprint } },
        { source: { equals: 'business-profile' } },
      ],
    },
  })

  return byFp.docs[0]
}

export const syncBusinessProfileUpdatesToPosts = async ({
  autoPublishUpdates,
  profileId,
  profileName,
  rawProfile,
  req,
}: {
  autoPublishUpdates: boolean
  profileId: string
  profileName: string
  rawProfile: BusinessProfileSyncData
  req: PayloadRequest
}): Promise<{ created: number; skipped: number; updated: number }> => {
  const updates = rawProfile.updates ?? []
  if (!updates.length) {
    return { created: 0, skipped: 0, updated: 0 }
  }

  const fetchedAt = rawProfile.fetchedAt
  let created = 0
  let updated = 0
  let skipped = 0

  for (const update of updates) {
    const fingerprint = computeGoogleUpdateFingerprint(profileId, update)
    const googleUpdateId = update.id?.trim() || undefined

    const existing = await findExistingSyncedPost({
      fingerprint,
      googleUpdateId,
      profileId,
      req,
    })

    const title = buildTitle(update, profileName)
    const contentText = buildContentText(update, title)

    if (!title.trim() && !contentText.trim()) {
      skipped += 1
      continue
    }

    const baseSlug = `bp-up-${fingerprint.slice(0, 20)}`
    const slug = await ensureUniquePostSlug({
      baseSlug,
      excludeId: existing?.id,
      req,
    })

    const baseData = {
      _status: autoPublishUpdates ? ('published' as const) : ('draft' as const),
      businessProfile: profileId,
      content: lexicalParagraph(contentText),
      googleActionUrl: update.actionUrl?.trim() || null,
      googlePostType: normalizeGooglePostType(update.type),
      googlePublishedAt: parseOptionalIsoDate(update.publishedAt),
      googleSourceUrl: update.sourceUrl?.trim() || null,
      googleUpdateFingerprint: fingerprint,
      googleUpdateId: googleUpdateId ?? null,
      googleUpdatedAt: parseOptionalIsoDate(update.updatedAt),
      profileLastSyncedAt: fetchedAt,
      profileSyncError: null,
      profileSyncStatus: 'success' as const,
      slug,
      source: 'business-profile' as const,
      title,
    }

    if (existing) {
      await req.payload.update({
        collection: 'posts',
        context: programmaticPostContext,
        data: baseData,
        id: existing.id,
        overrideAccess: true,
        req,
      })
      updated += 1
    } else {
      await req.payload.create({
        collection: 'posts',
        context: programmaticPostContext,
        data: baseData,
        depth: 0,
        overrideAccess: true,
        req,
      })
      created += 1
    }
  }

  return { created, skipped, updated }
}
