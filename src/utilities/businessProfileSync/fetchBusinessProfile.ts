import type { PayloadRequest } from 'payload'

import { fetchViaFirecrawl } from './fetchViaFirecrawl'
import { getBusinessProfileSyncOverrides } from './getBusinessProfileSyncOverrides'
import { normalizeBusinessProfile } from './normalizeBusinessProfile'
import { parseBusinessProfile } from './parseBusinessProfile'
import { parseBusinessProfilePayload } from './parsePopularTimesPayload'
import { buildGoogleMapsSearchUrl } from './resolveGooglePlaceId'
import { upgradeSmallGooglePhotosInSyncData } from './upgradeGooglePhotoUrls'
import type {
  BusinessProfileMenu,
  BusinessProfilePhoto,
  BusinessProfileRelatedPlace,
  BusinessProfileReview,
  BusinessProfileService,
  BusinessProfileSyncData,
} from './types'

const hasPopularTimesData = (data: BusinessProfileSyncData['popularTimes']): boolean =>
  Boolean(
    typeof data?.currentPopularity === 'number' ||
      data?.weekly?.some((day) => day.data.some((value) => value > 0)) ||
      data?.waitTimes?.some((day) => day.data.some((value) => value > 0)),
  )

const fetchStructuredMapProfile = async ({
  address,
  googleCookie,
  logRawHtml,
  maxUpdates,
  name,
  timeoutMs,
  waitForMs,
}: {
  address?: string
  googleCookie?: string
  logRawHtml?: boolean
  maxUpdates?: number
  name?: string
  timeoutMs?: number
  waitForMs?: number
}): Promise<Partial<BusinessProfileSyncData> | undefined> => {
  if (!name) return undefined

  try {
    const result = await fetchViaFirecrawl(buildGoogleMapsSearchUrl({ address, name }), {
      googleCookie,
      logRawHtml,
      timeoutMs,
      waitForMs,
    })

    const structured = parseBusinessProfilePayload(result.rawText)
    const parsed = parseBusinessProfile({
      maxUpdates,
      rawText: result.rawText,
    })

    return {
      ...structured,
      // Let the structured pass contribute updates when primary scrape omits them.
      updates: parsed.updates,
    }
  } catch {
    return undefined
  }
}

const mergeDefined = <T extends Record<string, unknown>>(
  fallback: T | undefined,
  override: Partial<T> | undefined,
): T | undefined => {
  if (!fallback && !override) return undefined

  const merged = { ...(fallback ?? {}) } as T

  for (const [key, value] of Object.entries(override ?? {})) {
    if (value !== undefined && value !== null) {
      ;(merged as Record<string, unknown>)[key] = value
    }
  }

  return merged
}

const removeNullishFields = <T>(value: T): T => {
  if (Array.isArray(value)) {
    return value.map((item) => removeNullishFields(item)) as T
  }

  if (!value || typeof value !== 'object') return value

  return Object.fromEntries(
    Object.entries(value)
      .filter(([, entry]) => entry !== undefined && entry !== null)
      .map(([key, entry]) => [key, removeNullishFields(entry)]),
  ) as T
}

const mergeByURL = <T extends { url?: string }>(
  fallback: T[] | undefined,
  override: T[] | undefined,
): T[] | undefined => {
  const merged: T[] = []
  const seen = new Set<string>()

  for (const item of [...(fallback ?? []), ...(override ?? [])]) {
    const key = item.url
    if (key && seen.has(key)) continue
    if (key) seen.add(key)
    merged.push(item)
  }

  return merged.length ? merged : undefined
}

const mergeMenus = (
  fallback: BusinessProfileMenu[] | undefined,
  override: BusinessProfileMenu[] | undefined,
): BusinessProfileMenu[] | undefined => mergeByURL(fallback, override)

const mergeStrings = (fallback: string[] | undefined, override: string[] | undefined): string[] | undefined => {
  const merged: string[] = []
  const seen = new Set<string>()

  for (const item of [...(fallback ?? []), ...(override ?? [])]) {
    const key = item.toLowerCase()
    if (seen.has(key)) continue

    seen.add(key)
    merged.push(item)
  }

  return merged.length ? merged : undefined
}

const mergeServices = (
  fallback: BusinessProfileService[] | undefined,
  override: BusinessProfileService[] | undefined,
): BusinessProfileService[] | undefined => {
  const merged: BusinessProfileService[] = []
  const seen = new Set<string>()

  for (const item of [...(fallback ?? []), ...(override ?? [])]) {
    const key = [item.name, item.description].filter(Boolean).join('|').toLowerCase()
    if (seen.has(key)) continue

    seen.add(key)
    merged.push(item)
  }

  return merged.length ? merged : undefined
}

const mergeReviews = (
  fallback: BusinessProfileReview[] | undefined,
  override: BusinessProfileReview[] | undefined,
): BusinessProfileReview[] | undefined => {
  const merged: BusinessProfileReview[] = []
  const seen = new Set<string>()

  for (const item of [...(fallback ?? []), ...(override ?? [])]) {
    const key = [item.author, item.publishedAt, item.rating, item.text].filter(Boolean).join('|').toLowerCase()
    if (seen.has(key)) continue

    seen.add(key)
    merged.push(item)
  }

  return merged.length ? merged : undefined
}

const mergeRelatedPlaces = (
  fallback: BusinessProfileRelatedPlace[] | undefined,
  override: BusinessProfileRelatedPlace[] | undefined,
): BusinessProfileRelatedPlace[] | undefined => {
  const merged: BusinessProfileRelatedPlace[] = []
  const seen = new Set<string>()

  for (const item of [...(fallback ?? []), ...(override ?? [])]) {
    const key = [item.name, item.address].filter(Boolean).join('|').toLowerCase()
    if (seen.has(key)) continue

    seen.add(key)
    merged.push(item)
  }

  return merged.length ? merged : undefined
}

const isGalleryCTA = (photo: BusinessProfilePhoto): boolean =>
  Boolean(photo.caption && /^see all \d+ photos/i.test(photo.caption))

const mergePhotos = (
  fallback: BusinessProfilePhoto[] | undefined,
  override: BusinessProfilePhoto[] | undefined,
): BusinessProfilePhoto[] | undefined => {
  if (!fallback?.length) return override
  if (!override?.length) return fallback
  if (override.length === 1 && isGalleryCTA(override[0]!)) return fallback
  if (fallback.length === 1 && isGalleryCTA(fallback[0]!)) return override
  if (override.some(isGalleryCTA) && !fallback.some(isGalleryCTA)) return fallback

  return override.length > fallback.length ? override : fallback
}

const mergeUpdates = (
  fallback: BusinessProfileSyncData['updates'],
  override: BusinessProfileSyncData['updates'],
): BusinessProfileSyncData['updates'] => {
  if (override?.length) return override
  return fallback
}

export const mergeStructuredProfile = ({
  fallbackName,
  normalized,
  structured,
}: {
  fallbackName?: string
  normalized: BusinessProfileSyncData
  structured?: Partial<BusinessProfileSyncData>
}): BusinessProfileSyncData => {
  const popularTimes = hasPopularTimesData(structured?.popularTimes)
    ? structured?.popularTimes
    : hasPopularTimesData(normalized.popularTimes)
      ? normalized.popularTimes
      : structured?.popularTimes ?? normalized.popularTimes

  return {
    ...normalized,
    amenities: mergeStrings(normalized.amenities, structured?.amenities),
    contact: mergeDefined(normalized.contact, structured?.contact),
    hours: structured?.hours ?? normalized.hours,
    identity: mergeDefined(normalized.identity, {
      ...structured?.identity,
      name: structured?.identity?.name || normalized.identity?.name || fallbackName,
    }),
    location: mergeDefined(normalized.location, {
      ...structured?.location,
      mapsUrl: normalized.location?.mapsUrl,
    }),
    menus: mergeMenus(normalized.menus, structured?.menus),
    photos: mergePhotos(normalized.photos, structured?.photos),
    popularTimes,
    rating: mergeDefined(normalized.rating, structured?.rating),
    relatedPlaces: mergeRelatedPlaces(normalized.relatedPlaces, structured?.relatedPlaces),
    reviews: mergeReviews(normalized.reviews, structured?.reviews),
    services: mergeServices(normalized.services, structured?.services),
    updates: mergeUpdates(normalized.updates, structured?.updates),
  }
}

export const fetchBusinessProfile = async ({
  fallbackName,
  maxPhotos,
  maxReviews,
  maxUpdates,
  req,
  url,
}: {
  fallbackName?: string
  maxPhotos?: number
  maxReviews?: number
  maxUpdates?: number
  req: PayloadRequest
  url: string
}): Promise<BusinessProfileSyncData & { transport: 'direct' | 'firecrawl' }> => {
  const overrides = await getBusinessProfileSyncOverrides(req)
  const transport =
    overrides.fetchTransport ?? process.env.BUSINESS_PROFILE_FETCH_TRANSPORT ?? 'firecrawl'

  if (transport !== 'firecrawl') {
    throw new Error('Direct business profile scraping is not implemented; use Firecrawl transport')
  }

  const result = await fetchViaFirecrawl(url, {
    googleCookie: overrides.googleCookie,
    logRawHtml: overrides.logRawHtml,
    timeoutMs: overrides.firecrawlTimeoutMs,
    waitForMs: overrides.firecrawlWaitForMs,
  })

  const normalized = normalizeBusinessProfile({
    maxPhotos,
    maxReviews,
    maxUpdates,
    rawText: result.rawText,
    sourceUrl: url,
  })
  const structured = await fetchStructuredMapProfile({
    address: normalized.location?.address,
    googleCookie: overrides.googleCookie,
    logRawHtml: overrides.logRawHtml,
    // Prefer known profile name; parser-derived names can degrade to generic labels like "Menu".
    name: fallbackName || normalized.identity?.name,
    maxUpdates,
    timeoutMs: overrides.firecrawlTimeoutMs,
    waitForMs: overrides.firecrawlWaitForMs,
  })
  const merged = mergeStructuredProfile({
    fallbackName,
    normalized,
    structured,
  })

  return {
    ...removeNullishFields(upgradeSmallGooglePhotosInSyncData(merged)),
    transport: result.transport,
  }
}
